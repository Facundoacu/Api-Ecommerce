import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, IsUrl, MaxLength, Min } from 'class-validator';

export class CreateImageDto {
  @ApiProperty({ example: 'https://images.unsplash.com/photo-123?w=800' })
  // require_tld: false -> acepta también las subidas locales (http://localhost:3000/uploads/...)
  @IsUrl({ require_tld: false, require_protocol: true, protocols: ['http', 'https'] }, { message: 'url debe ser una dirección http o https válida' })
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
