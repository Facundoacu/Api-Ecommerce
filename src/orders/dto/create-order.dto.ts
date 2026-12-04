// Body de POST /api/orders. Los productos NO vienen acá: salen del carrito del usuario.
// Así el cliente no puede mandar precios ni cantidades inventadas.
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { ShippingAddressDto } from './shipping-address.dto';

export class CreateOrderDto {
  @ApiProperty({ type: ShippingAddressDto })
  @ValidateNested()
  @Type(() => ShippingAddressDto)
  shippingAddress: ShippingAddressDto;

  @ApiPropertyOptional({ example: 'Es para regalo' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
