// Filtros y paginación del listado: GET /api/products?page=1&limit=20&search=mate&category=mates
// Todo lo que llega por query string es TEXTO: @Type y @Transform lo convierten antes de validar.
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export const PRODUCT_SORTS = ['newest', 'oldest', 'name_asc', 'name_desc'] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

export class QueryProductsDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ default: 20, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100) // sin tope, alguien podría pedir limit=1000000 y tirar la base
  limit: number = 20;

  @ApiPropertyOptional({ description: 'Busca en nombre, descripción y marca', example: 'mate' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ description: 'Slug de la categoría (incluye sus subcategorías)', example: 'mates' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({ example: 10000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minPrice?: number;

  @ApiPropertyOptional({ example: 50000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxPrice?: number;

  @ApiPropertyOptional({ description: 'Solo destacados' })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true') // "true" (texto) -> true
  @IsBoolean()
  featured?: boolean;

  @ApiPropertyOptional({ enum: PRODUCT_SORTS, default: 'newest' })
  @IsOptional()
  @IsIn(PRODUCT_SORTS)
  sort: ProductSort = 'newest';
}
