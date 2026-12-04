// Body de POST /api/cart/items: qué variante agregar y cuántas unidades.
import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsUUID, Max, Min } from 'class-validator';

export class AddCartItemDto {
  @ApiProperty({ description: 'ID de la variante (no del producto)', example: '3f1c2b9e-8d4a-4c1e-9f0b-2a7d5e6c1b3a' })
  @IsUUID('4', { message: 'variantId debe ser un UUID válido' })
  variantId: string;

  @ApiProperty({ example: 1, minimum: 1, maximum: 99 })
  @IsInt({ message: 'quantity debe ser un número entero' })
  @Min(1, { message: 'La cantidad mínima es 1' })
  @Max(99, { message: 'La cantidad máxima por ítem es 99' })
  quantity: number;
}
