// Una variante es lo que realmente se compra: tiene su propio SKU, precio y stock.
// Ej: "Mate Imperial" (producto) -> "Virola de alpaca - Negro" (variante).
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsNumber, IsObject, IsOptional, IsString, Length, Matches, Min } from 'class-validator';

export class CreateVariantDto {
  @ApiProperty({ example: 'MATE-IMP-NEG', description: 'Código interno: mayúsculas, números y guiones' })
  @IsString()
  @Length(2, 50)
  @Matches(/^[A-Z0-9-]+$/, { message: 'sku solo admite mayúsculas, números y guiones' })
  sku: string;

  @ApiProperty({ example: 'Virola de alpaca - Negro' })
  @IsString()
  @Length(1, 100)
  name: string;

  @ApiProperty({ example: 25000 })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'price debe tener hasta 2 decimales' })
  @Min(0)
  price: number;

  @ApiPropertyOptional({ example: 30000, description: 'Precio "antes", para mostrar el descuento' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'compareAtPrice debe tener hasta 2 decimales' })
  @Min(0)
  compareAtPrice?: number;

  @ApiPropertyOptional({ example: 10 })
  @IsOptional()
  @IsInt()
  @Min(0)
  stock?: number;

  @ApiPropertyOptional({ type: 'object', additionalProperties: true, example: { color: 'negro', virola: 'alpaca' } })
  @IsOptional()
  @IsObject()
  attributes?: Record<string, string | number | boolean>;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
