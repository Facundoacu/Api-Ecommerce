// Servicio del carrito. Cada usuario tiene UN carrito (Cart.userId es @unique).
// El userId siempre viene del token (nunca del body ni de la URL): nadie puede tocar el carrito de otro.
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AddCartItemDto } from './dto/add-cart-item.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';

const MAX_PER_ITEM = 99;

// Qué se trae de cada ítem: la variante (precio, stock) y su producto (nombre, slug, foto principal).
const CART_INCLUDE = {
  items: {
    orderBy: { createdAt: 'asc' },
    include: {
      variant: {
        select: {
          id: true,
          sku: true,
          name: true,
          price: true,
          compareAtPrice: true,
          stock: true,
          isActive: true,
          product: {
            select: {
              id: true,
              name: true,
              slug: true,
              isActive: true,
              images: { orderBy: { position: 'asc' }, take: 1, select: { url: true, alt: true } },
            },
          },
        },
      },
    },
  },
} satisfies Prisma.CartInclude;

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  // Devuelve el carrito con subtotales y total. La primera vez lo crea vacío (upsert).
  async getCart(userId: string) {
    const cart = await this.prisma.cart.upsert({
      where: { userId },
      update: {},
      create: { userId },
      include: CART_INCLUDE,
    });

    // Plata con Decimal: .mul() y .add() en lugar de * y +, para no perder precisión.
    let total = new Prisma.Decimal(0);
    let itemCount = 0;

    const items = cart.items.map((item) => {
      const { variant } = item;
      const subtotal = variant.price.mul(item.quantity);
      total = total.add(subtotal);
      itemCount += item.quantity;

      // El carrito no reserva stock: si mientras tanto alguien compró o el admin desactivó
      // el producto, el ítem se marca como no disponible (la orden lo va a rechazar).
      const available = variant.isActive && variant.product.isActive && variant.stock >= item.quantity;

      return { id: item.id, quantity: item.quantity, subtotal, available, variant };
    });

    return { id: cart.id, items, itemCount, total };
  }

  async addItem(userId: string, dto: AddCartItemDto) {
    // 1) La variante tiene que existir y estar a la venta (ella y su producto).
    const variant = await this.prisma.productVariant.findUnique({
      where: { id: dto.variantId },
      include: { product: { select: { isActive: true } } },
    });
    if (!variant || !variant.isActive || !variant.product.isActive) {
      throw new NotFoundException('La variante no existe o no está disponible');
    }

    // 2) Si ya estaba en el carrito, se SUMA la cantidad (y el total no puede superar el stock).
    const cart = await this.getOrCreateCart(userId);
    const key = { cartId: cart.id, variantId: variant.id };
    const existing = await this.prisma.cartItem.findUnique({ where: { cartId_variantId: key } });
    const newQuantity = (existing?.quantity ?? 0) + dto.quantity;

    this.ensureQuantityIsValid(newQuantity, variant.stock, existing?.quantity ?? 0);

    // 3) upsert sobre la clave única compuesta (cartId + variantId): crea el ítem o lo actualiza.
    await this.prisma.cartItem.upsert({
      where: { cartId_variantId: key },
      update: { quantity: newQuantity },
      create: { ...key, quantity: dto.quantity },
    });

    return this.getCart(userId);
  }

  // Cambia la cantidad (la NUEVA cantidad, no cuánto sumar).
  async updateItem(userId: string, itemId: string, dto: UpdateCartItemDto) {
    const item = await this.findOwnItem(userId, itemId);
    this.ensureQuantityIsValid(dto.quantity, item.variant.stock);

    await this.prisma.cartItem.update({ where: { id: itemId }, data: { quantity: dto.quantity } });
    return this.getCart(userId);
  }

  async removeItem(userId: string, itemId: string) {
    await this.findOwnItem(userId, itemId);
    await this.prisma.cartItem.delete({ where: { id: itemId } });
    return this.getCart(userId);
  }

  async clear(userId: string) {
    const cart = await this.getOrCreateCart(userId);
    await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    return this.getCart(userId);
  }

  // ---------------------------------------------------------------- helpers

  private getOrCreateCart(userId: string) {
    return this.prisma.cart.upsert({ where: { userId }, update: {}, create: { userId } });
  }

  // Busca el ítem SOLO dentro del carrito del usuario logueado.
  // Si es de otro usuario, responde 404 (no 403): así no se revela que ese ítem existe.
  private async findOwnItem(userId: string, itemId: string) {
    const item = await this.prisma.cartItem.findFirst({
      where: { id: itemId, cart: { userId } },
      include: { variant: { select: { stock: true } } },
    });
    if (!item) throw new NotFoundException('El ítem no está en tu carrito');
    return item;
  }

  // inCart: cuántas había antes en el carrito (para que el mensaje se entienda al sumar).
  private ensureQuantityIsValid(quantity: number, stock: number, inCart = 0) {
    if (quantity > MAX_PER_ITEM) {
      throw new BadRequestException(`La cantidad máxima por producto es ${MAX_PER_ITEM}`);
    }
    if (quantity > stock) {
      if (stock === 0) throw new BadRequestException('No hay stock de este producto');
      const detail = inCart > 0 ? ` y ya tenés ${inCart} en el carrito` : '';
      const left = stock === 1 ? 'Solo queda 1 unidad' : `Solo quedan ${stock} unidades`;
      throw new BadRequestException(`${left}${detail}`);
    }
  }
}
