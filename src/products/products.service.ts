// Servicio de productos: catálogo, variantes e imágenes.
// Las validaciones de FORMATO están en los DTO; acá van las reglas de NEGOCIO
// (que la categoría exista, que no se repitan SKU, que quede al menos una variante...).
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import slugify from 'slugify';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateImageDto } from './dto/create-image.dto';
import { CreateProductDto } from './dto/create-product.dto';
import { CreateVariantDto } from './dto/create-variant.dto';
import { ProductSort, QueryProductsDto } from './dto/query-products.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { UpdateVariantDto } from './dto/update-variant.dto';

// Qué datos se devuelven en el DETALLE de un producto.
const PRODUCT_DETAIL = {
  category: { select: { id: true, name: true, slug: true } },
  images: { orderBy: { position: 'asc' } },
  variants: { orderBy: { price: 'asc' } },
} satisfies Prisma.ProductInclude;

// En el LISTADO se devuelve menos: solo la foto principal y las variantes activas.
const PRODUCT_LIST = {
  category: { select: { id: true, name: true, slug: true } },
  images: { orderBy: { position: 'asc' }, take: 1 },
  variants: {
    where: { isActive: true },
    orderBy: { price: 'asc' },
    select: { id: true, name: true, price: true, compareAtPrice: true, stock: true },
  },
} satisfies Prisma.ProductInclude;

const SORTS: Record<ProductSort, Prisma.ProductOrderByWithRelationInput> = {
  newest: { createdAt: 'desc' },
  oldest: { createdAt: 'asc' },
  name_asc: { name: 'asc' },
  name_desc: { name: 'desc' },
};

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  // ---------------------------------------------------------------- productos

  async create(dto: CreateProductDto) {
    const { variants, images, ...product } = dto;
    const slug = this.toSlug(product.name);

    await this.ensureSlugIsFree(slug);
    if (product.categoryId) await this.ensureCategoryExists(product.categoryId);
    await this.ensureSkusAreFree(variants.map((v) => v.sku));

    // "Nested write": producto + variantes + imágenes en UNA transacción.
    // Si falla cualquier parte, no se guarda nada.
    return this.prisma.product.create({
      data: {
        ...product,
        slug,
        variants: { create: variants },
        images: images?.length ? { create: images } : undefined,
      },
      include: PRODUCT_DETAIL,
    });
  }

  // Listado público con filtros y paginación.
  async findAll(query: QueryProductsDto) {
    const { page, limit, search, category, minPrice, maxPrice, featured, sort } = query;

    // Cada filtro que viene se suma al AND. Los que no vienen, no filtran.
    const and: Prisma.ProductWhereInput[] = [{ isActive: true }];

    if (search) {
      and.push({
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
          { brand: { contains: search, mode: 'insensitive' } },
        ],
      });
    }

    // La categoría o cualquiera de sus subcategorías: ?category=mates trae también "mates-de-calabaza".
    if (category) {
      and.push({ OR: [{ category: { slug: category } }, { category: { parent: { slug: category } } }] });
    }

    if (featured) and.push({ isFeatured: true });

    // El precio está en las variantes: el producto entra si ALGUNA variante activa cae en el rango.
    if (minPrice !== undefined || maxPrice !== undefined) {
      and.push({
        variants: { some: { isActive: true, price: { gte: minPrice, lte: maxPrice } } },
      });
    }

    const where: Prisma.ProductWhereInput = { AND: and };

    // Las dos consultas (página + total) en paralelo y en una sola transacción.
    const [data, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        include: PRODUCT_LIST,
        orderBy: SORTS[sort],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string) {
    const product = await this.prisma.product.findUnique({ where: { id }, include: PRODUCT_DETAIL });
    if (!product) throw new NotFoundException(`No existe el producto ${id}`);
    return product;
  }

  // Detalle público (la página del producto en la tienda): un producto inactivo no se muestra.
  async findBySlug(slug: string) {
    const product = await this.prisma.product.findUnique({
      where: { slug },
      include: { ...PRODUCT_DETAIL, variants: { where: { isActive: true }, orderBy: { price: 'asc' } } },
    });
    if (!product || !product.isActive) throw new NotFoundException(`No existe el producto ${slug}`);
    return product;
  }

  async update(id: string, dto: UpdateProductDto) {
    const current = await this.findOne(id);
    const data: Prisma.ProductUncheckedUpdateInput = { ...dto };

    // Si cambia el nombre, cambia el slug (y tiene que seguir siendo único).
    if (dto.name) {
      const slug = this.toSlug(dto.name);
      if (slug !== current.slug) await this.ensureSlugIsFree(slug);
      data.slug = slug;
    }
    if (dto.categoryId) await this.ensureCategoryExists(dto.categoryId);

    return this.prisma.product.update({ where: { id }, data, include: PRODUCT_DETAIL });
  }

  // Borra el producto con sus variantes e imágenes (onDelete: Cascade en el esquema).
  // Las órdenes viejas NO se pierden: OrderItem guarda una copia del nombre, SKU y precio.
  // En muchas tiendas se prefiere "desactivar" (PATCH isActive: false) en lugar de borrar.
  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.product.delete({ where: { id } });
    return { message: 'Producto eliminado' };
  }

  // ---------------------------------------------------------------- variantes

  async addVariant(productId: string, dto: CreateVariantDto) {
    await this.findOne(productId);
    await this.ensureSkusAreFree([dto.sku]);
    return this.prisma.productVariant.create({ data: { ...dto, productId } });
  }

  async updateVariant(variantId: string, dto: UpdateVariantDto) {
    const variant = await this.findVariant(variantId);
    if (dto.sku && dto.sku !== variant.sku) await this.ensureSkusAreFree([dto.sku]);
    return this.prisma.productVariant.update({ where: { id: variantId }, data: dto });
  }

  async removeVariant(variantId: string) {
    const variant = await this.findVariant(variantId);

    // Regla: un producto no puede quedarse sin variantes (no tendría precio ni stock).
    const count = await this.prisma.productVariant.count({ where: { productId: variant.productId } });
    if (count <= 1) {
      throw new BadRequestException('No se puede borrar la única variante. Desactivá o borrá el producto.');
    }

    await this.prisma.productVariant.delete({ where: { id: variantId } });
    return { message: 'Variante eliminada' };
  }

  // ---------------------------------------------------------------- imágenes

  async addImage(productId: string, dto: CreateImageDto) {
    await this.findOne(productId);
    return this.prisma.productImage.create({ data: { ...dto, productId } });
  }

  async removeImage(imageId: string) {
    const image = await this.prisma.productImage.findUnique({ where: { id: imageId } });
    if (!image) throw new NotFoundException(`No existe la imagen ${imageId}`);
    await this.prisma.productImage.delete({ where: { id: imageId } });
    return { message: 'Imagen eliminada' };
  }

  // ---------------------------------------------------------------- helpers

  private async findVariant(id: string) {
    const variant = await this.prisma.productVariant.findUnique({ where: { id } });
    if (!variant) throw new NotFoundException(`No existe la variante ${id}`);
    return variant;
  }

  private async ensureSlugIsFree(slug: string) {
    const exists = await this.prisma.product.findUnique({ where: { slug }, select: { id: true } });
    if (exists) throw new ConflictException('Ya existe un producto con ese nombre');
  }

  private async ensureCategoryExists(categoryId: string) {
    const exists = await this.prisma.category.findUnique({ where: { id: categoryId }, select: { id: true } });
    if (!exists) throw new NotFoundException(`No existe la categoría ${categoryId}`);
  }

  private async ensureSkusAreFree(skus: string[]) {
    // 1) Repetidos dentro del mismo request: ["A", "A"]
    const repeated = skus.filter((sku, i) => skus.indexOf(sku) !== i);
    if (repeated.length) throw new BadRequestException(`SKU repetido en el pedido: ${repeated.join(', ')}`);

    // 2) Ya usados por otra variante en la base
    const taken = await this.prisma.productVariant.findMany({
      where: { sku: { in: skus } },
      select: { sku: true },
    });
    if (taken.length) throw new ConflictException(`SKU ya usado: ${taken.map((v) => v.sku).join(', ')}`);
  }

  private toSlug(text: string) {
    return slugify(text, { lower: true, strict: true });
  }
}
