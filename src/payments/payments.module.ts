import { Module } from '@nestjs/common';
import { OrdersModule } from '../orders/orders.module';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

@Module({
  imports: [OrdersModule], // para usar OrdersService.changeStatus (PENDING -> PAID)
  controllers: [PaymentsController],
  providers: [PaymentsService],
})
export class PaymentsModule {}
