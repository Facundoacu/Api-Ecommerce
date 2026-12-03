// Servicio: la lógica de negocio. Habla con la base a través de PrismaService.
// No sabe nada de HTTP (rutas, status codes): eso es trabajo del controlador.
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import slugify from 'slugify';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoriesService {
  // Inyección de dependencias: Nest crea PrismaService y nos lo pasa solo.
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateCategoryDto) {
    const slug = this.toSlug(dto.name); // "Mates de Calabaza" -> "mates-de-calabaza"
    try {
      return await this.prisma.category.create({ data: { ...dto, slug } });
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Lista las categorías principales con sus subcategorías adentro.
  findAll() {
    return this.prisma.category.findMany({
      where: { parentId: null },
      orderBy: { position: 'asc' },
      include: { children: { orderBy: { position: 'asc' } } },
    });
  }

  async findOne(id: string) {
    const category = await this.prisma.category.findUnique({
      where: { id },
      include: { children: true },
    });
    if (!category) throw new NotFoundException(`No existe la categoría ${id}`);
    return category;
  }
  async findBySlug(slug: string) {
    const category = await this.prisma.category.findUnique({
      where: { slug },
      include: {
      children: {
      where: { isActive: true },
      orderBy: { position: 'asc' },
      },
      },
    });
    if (!category) throw new NotFoundException(`No existe la categoría ${slug}`);
    return category;
  }
  async update(id: string, dto: UpdateCategoryDto) {
    await this.findOne(id); // si no existe, corta acá con 404
    const data = dto.name ? { ...dto, slug: this.toSlug(dto.name) } : dto;
    try {
      return await this.prisma.category.update({ where: { id }, data });
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async remove(id: string) {
    await this.findOne(id);
    // Por el onDelete: SetNull del esquema, sus productos y subcategorías quedan sin padre.
    return this.prisma.category.delete({ where: { id } });
  }

  private toSlug(text: string) {
    return slugify(text, { lower: true, strict: true });
  }

  // Traduce los errores de Prisma a respuestas HTTP entendibles.
  private handleError(error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') return new ConflictException('Ya existe una categoría con ese nombre');
      if (error.code === 'P2003') return new NotFoundException('La categoría padre no existe');
    }
    return error;
  }
}
