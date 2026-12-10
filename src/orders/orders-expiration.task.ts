// Tarea programada: cada 5 minutos cancela las órdenes PENDING que vencieron sin pagarse.
// Al cancelarlas, changeStatus devuelve el stock: así una orden abandonada no "secuestra"
// unidades para siempre.
import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { OrdersService } from './orders.service';

@Injectable()
export class OrdersExpirationTask implements OnApplicationBootstrap {
  private readonly logger = new Logger(OrdersExpirationTask.name);
  private readonly paymentMinutes: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly ordersService: OrdersService,
    config: ConfigService,
  ) {
    this.paymentMinutes = Number(config.get('ORDER_PAYMENT_MINUTES', 30));
  }

  // Al arrancar la API también se revisa: si estuvo apagada días, las órdenes vencidas se cancelan
  // enseguida y no quedan como "pendientes" hasta el próximo ciclo de 5 minutos.
  onApplicationBootstrap() {
    void this.cancelExpiredOrders();
  }

  @Cron(CronExpression.EVERY_5_MINUTES)
  async cancelExpiredOrders() {
    const limit = new Date(Date.now() - this.paymentMinutes * 60_000);

    const expired = await this.prisma.order.findMany({
      where: {
        status: 'PENDING',
        createdAt: { lt: limit },
        // Si hay un pago aprobado o todavía en proceso, no se toca: el webhook lo va a resolver.
        payments: { none: { status: { in: ['APPROVED', 'PENDING'] } } },
      },
      select: { id: true, orderNumber: true },
    });

    for (const order of expired) {
      try {
        await this.ordersService.changeStatus(order.id, 'CANCELLED');
        this.logger.log(`Orden #${order.orderNumber} vencida: cancelada y stock devuelto`);
      } catch (error) {
        // Si justo cambió de estado (por ejemplo, se pagó), se saltea y sigue con las demás.
        this.logger.warn(`No se pudo cancelar la orden #${order.orderNumber}: ${(error as Error).message}`);
      }
    }
  }
}
