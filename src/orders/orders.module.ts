import { Module } from '@nestjs/common';
import { OrdersExpirationTask } from './orders-expiration.task';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  controllers: [OrdersController],
  providers: [OrdersService, OrdersExpirationTask],
  exports: [OrdersService], // pagos lo va a usar para marcar la orden como PAID
})
export class OrdersModule {}
