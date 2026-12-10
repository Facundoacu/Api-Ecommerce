// Servicio de órdenes: convierte el carrito en una compra.
//
// Una orden es un REGISTRO HISTÓRICO: guarda una "foto" de los productos, precios y dirección
// del momento de la compra. Si mañana cambia un precio, las órdenes viejas no se modifican.
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '../generated/prisma/client';
import { OrderStatus } from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { QueryOrdersDto } from './dto/query-orders.dto';

// Qué cambios de estado están permitidos. Cualquier otro responde 400.
//   PENDING → PAID → PREPARING → SHIPPED → DELIVERED
//   y se puede cancelar mientras no se haya despachado.
const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['PAID', 'CANCELLED'],
  PAID: ['PREPARING', 'CANCELLED'],
  PREPARING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

const ORDER_INCLUDE = {
  items: true,
  payments: { orderBy: { createdAt: 'desc' } },
} satisfies Prisma.OrderInclude;

@Injectable()
export class OrdersService {
  private readonly paymentMinutes: number;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.paymentMinutes = Number(config.get('ORDER_PAYMENT_MINUTES', 30));
  }

  // Hasta cuándo se puede pagar una orden pendiente (después, la tarea de vencimiento la cancela).
  // Se agrega a la respuesta para que el frontend lo muestre: "Pagá antes de las 15:42".
  private withPayBefore<T extends { status: OrderStatus; createdAt: Date }>(order: T) {
    const payBefore =
      order.status === 'PENDING' ? new Date(order.createdAt.getTime() + this.paymentMinutes * 60_000) : null;
    return { ...order, payBefore };
  }

  // ------------------------------------------------------------------ crear

  // Todo pasa dentro de UNA transacción: o se hace completo, o no se hace nada.
  // Si falla cualquier paso (sin stock, producto desactivado...), Prisma deshace todo lo anterior.
  create(userId: string, dto: CreateOrderDto) {
    return this.prisma.$transaction(async (tx) => {
      // 1) Leer el carrito con los datos actuales de cada variante.
      const cart = await tx.cart.findUnique({
        where: { userId },
        include: {
          items: {
            include: { variant: { include: { product: { select: { name: true, isActive: true } } } } },
          },
        },
      });
      if (!cart || cart.items.length === 0) {
        throw new BadRequestException('El carrito está vacío');
      }

      // 2) Revisar que todo siga a la venta (el carrito no reserva nada: pudo cambiar).
      const unavailable = cart.items.filter((i) => !i.variant.isActive || !i.variant.product.isActive);
      if (unavailable.length) {
        const names = unavailable.map((i) => `${i.variant.product.name} (${i.variant.name})`).join(', ');
        throw new BadRequestException(`Ya no están disponibles: ${names}. Quitalos del carrito.`);
      }

      // 3) Descontar stock de forma ATÓMICA.
      //    "Restá 2 SOLO SI hay al menos 2" en una única operación de la base.
      //    Si dos clientes compran la última unidad al mismo tiempo, la base garantiza que solo
      //    a uno le funcione: al otro le devuelve count = 0 y cortamos (y se deshace todo).
      for (const item of cart.items) {
        const { count } = await tx.productVariant.updateMany({
          where: { id: item.variantId, stock: { gte: item.quantity } },
          data: { stock: { decrement: item.quantity } },
        });
        if (count === 0) {
          throw new ConflictException(
            `No hay stock suficiente de ${item.variant.product.name} (${item.variant.name}). ` +
              (item.variant.stock === 1 ? 'Queda 1 unidad.' : `Quedan ${item.variant.stock} unidades.`),
          );
        }
      }

      // 4) Calcular montos con Decimal (nada de * y + con plata).
      const subtotal = cart.items.reduce(
        (sum, i) => sum.add(i.variant.price.mul(i.quantity)),
        new Prisma.Decimal(0),
      );
      const shippingCost = await this.calculateShipping(tx, subtotal);
      const total = subtotal.add(shippingCost);

      // 5) Crear la orden con la "foto" de cada ítem (nombre, SKU y precio de HOY).
      const order = await tx.order.create({
        data: {
          userId,
          subtotal,
          shippingCost,
          total,
          shippingAddress: { ...dto.shippingAddress },
          notes: dto.notes,
          items: {
            create: cart.items.map((i) => ({
              variantId: i.variantId,
              productName: i.variant.product.name,
              variantName: i.variant.name,
              sku: i.variant.sku,
              unitPrice: i.variant.price,
              quantity: i.quantity,
            })),
          },
        },
        include: ORDER_INCLUDE,
      });

      // 6) Vaciar el carrito.
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

      return this.withPayBefore(order);
    });
  }

  // ------------------------------------------------------------------ cliente

  async findMine(userId: string, query: QueryOrdersDto) {
    const page = await this.paginate({ userId, status: query.status }, query);
    return { ...page, data: page.data.map((order) => this.withPayBefore(order)) };
  }

  // Solo encuentra la orden si es del usuario: si es de otro, 404 (no se revela que existe).
  async findMineById(userId: string, id: string) {
    const order = await this.prisma.order.findFirst({ where: { id, userId }, include: ORDER_INCLUDE });
    if (!order) throw new NotFoundException('La orden no existe');
    return this.withPayBefore(order);
  }

  // El cliente solo puede cancelar mientras la orden está PENDING (todavía no pagó).
  async cancelMine(userId: string, id: string) {
    const order = await this.findMineById(userId, id);
    if (order.status !== 'PENDING') {
      throw new BadRequestException('Solo se pueden cancelar órdenes pendientes de pago');
    }
    return this.changeStatus(id, 'CANCELLED');
  }

  // ------------------------------------------------------------------ admin

  // El admin ve además quién compró y el último intento de pago de cada orden
  findAll(query: QueryOrdersDto) {
    return this.paginate({ status: query.status }, query, {
      items: true,
      user: { select: { id: true, email: true, firstName: true, lastName: true, phone: true } },
      payments: { orderBy: { createdAt: 'desc' }, take: 1, select: { status: true, provider: true, createdAt: true } },
    });
  }

  async findOne(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        ...ORDER_INCLUDE,
        user: { select: { id: true, email: true, firstName: true, lastName: true, phone: true } },
      },
    });
    if (!order) throw new NotFoundException('La orden no existe');
    return order;
  }

  async updateStatus(id: string, status: OrderStatus) {
    await this.findOne(id);
    return this.changeStatus(id, status);
  }

  // ------------------------------------------------------------------ helpers

  // Cambia el estado validando la transición. Si se cancela, devuelve el stock.
  // También lo va a usar el módulo de pagos (PENDING → PAID cuando Mercado Pago aprueba).
  async changeStatus(id: string, newStatus: OrderStatus) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUniqueOrThrow({ where: { id }, include: { items: true } });

      if (!ALLOWED_TRANSITIONS[order.status].includes(newStatus)) {
        throw new BadRequestException(`No se puede pasar de ${order.status} a ${newStatus}`);
      }

      // Cancelar = devolver el stock que se había descontado al crear la orden.
      if (newStatus === 'CANCELLED') {
        for (const item of order.items) {
          if (!item.variantId) continue; // la variante pudo haberse borrado después de la compra
          await tx.productVariant.updateMany({
            where: { id: item.variantId },
            data: { stock: { increment: item.quantity } },
          });
        }
      }

      // updateMany con "status: order.status" en el where: si otro request cambió el estado
      // entre que lo leímos y ahora, no actualiza nada (count = 0) y avisamos.
      const { count } = await tx.order.updateMany({
        where: { id, status: order.status },
        data: { status: newStatus },
      });
      if (count === 0) throw new ConflictException('La orden cambió mientras se actualizaba. Probá de nuevo.');

      return tx.order.findUniqueOrThrow({ where: { id }, include: ORDER_INCLUDE });
    });
  }

  // Envío gratis si el subtotal llega al mínimo configurado; si no, el costo fijo de la tienda.
  private async calculateShipping(tx: Prisma.TransactionClient, subtotal: Prisma.Decimal) {
    const settings = await tx.storeSettings.findUnique({ where: { id: 1 } });
    if (!settings) return new Prisma.Decimal(0);
    const threshold = settings.freeShippingThreshold;
    if (threshold && subtotal.gte(threshold)) return new Prisma.Decimal(0);
    return settings.shippingCost;
  }

  private async paginate(
    where: Prisma.OrderWhereInput,
    { page, limit }: QueryOrdersDto,
    include: Prisma.OrderInclude = { items: true },
  ) {
    const [data, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        include,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.order.count({ where }),
    ]);
    return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }
}
