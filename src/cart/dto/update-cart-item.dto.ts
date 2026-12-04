// Body de PATCH /api/cart/items/:itemId: la cantidad NUEVA (no cuánto sumar).
// Es un DTO propio y no un PartialType: acá quantity es OBLIGATORIA y variantId no se puede cambiar.
import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';

export class UpdateCartItemDto {
  @ApiProperty({ example: 3, minimum: 1, maximum: 99 })
  @IsInt({ message: 'quantity debe ser un número entero' })
  @Min(1, { message: 'La cantidad mínima es 1. Para quitar el ítem, usá DELETE' })
  @Max(99, { message: 'La cantidad máxima por ítem es 99' })
  quantity: number;
}
