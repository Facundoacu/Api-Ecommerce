import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { OrderStatus } from '../../generated/prisma/enums';

export class UpdateOrderStatusDto {
  @ApiProperty({ enum: Object.values(OrderStatus), example: 'PREPARING' })
  @IsEnum(OrderStatus, { message: `status debe ser uno de: ${Object.values(OrderStatus).join(', ')}` })
  status: OrderStatus;
}
