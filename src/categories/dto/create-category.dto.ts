// DTO (Data Transfer Object): define qué datos acepta la API al crear una categoría.
// Los decoradores de class-validator son las reglas; si alguna falla, el ValidationPipe responde 400.
// Los de @nestjs/swagger (@ApiProperty) solo sirven para que aparezcan en /docs.
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, IsString, IsUrl, IsUUID, Length, Min } from 'class-validator';

export class CreateCategoryDto {
  @ApiProperty({ example: 'Mates de calabaza' })
  @IsString()
  @Length(2, 80)
  name: string;

  @ApiPropertyOptional({ example: 'Mates artesanales curados' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 'https://res.cloudinary.com/demo/mates.jpg' })
  @IsOptional()
  @IsUrl()
  imageUrl?: string;

  @ApiPropertyOptional({ description: 'ID de la categoría padre (para subcategorías)' })
  @IsOptional()
  @IsUUID()
  parentId?: string;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  position?: number;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
