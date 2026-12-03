import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, IsUrl, MaxLength, Min } from 'class-validator';

export class CreateImageDto {
  @ApiProperty({ example: 'https://res.cloudinary.com/demo/mate-imperial.jpg' })
  @IsUrl()
  url: string;

  @ApiPropertyOptional({ example: 'Mate imperial con virola de alpaca', description: 'Texto alternativo (accesibilidad y SEO)' })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  alt?: string;

  @ApiPropertyOptional({ example: 0, description: 'Orden: la 0 es la foto principal' })
  @IsOptional()
  @IsInt()
  @Min(0)
  position?: number;
}
