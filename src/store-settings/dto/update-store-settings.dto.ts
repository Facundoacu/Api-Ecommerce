// DTO del PATCH /api/store-settings: todos los campos son opcionales, se manda solo lo que cambia.
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsIn, IsNumber, IsOptional, IsString, IsUrl, Length, Min } from 'class-validator';

export const CURRENCIES = ['ARS', 'USD', 'EUR'];

export class UpdateStoreSettingsDto {
  @ApiPropertyOptional({ description: 'Nombre de la tienda', example: 'Mi Tienda' })
  @IsOptional()
  @IsString()
  @Length(2, 100)
  name?: string;

  
  @ApiPropertyOptional({ description: 'Costo de envío', example: 3500.5 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'shippingCost debe tener hasta 2 decimales' })
  @Min(0)
  shippingCost?: number;

  @ApiPropertyOptional({ description: 'URL del logo de la tienda', example: 'https://example.com/logo.png' })
  @IsOptional()
  @IsUrl()
  logoUrl?: string;
  
  @ApiPropertyOptional({description: 'Cambio de mail de la tienda', example: 'nuevoemail@tienda.com'})
  @IsOptional()
  @IsEmail()
  contactEmail?: string;
  
  @ApiPropertyOptional({ description: 'Cambio de teléfono de la tienda', example: '+1234567890' })
  @IsOptional()
  @IsString()
  contactPhone?: string;

  @ApiPropertyOptional({ description: 'La descripcion de la tienda tiene un limite de 500 caracteres', example: 'Esta es la descripción de mi tienda' })
  @IsOptional()
  @Length(10, 500)
  @IsString()
  description?: string;

  @ApiPropertyOptional({description: 'Tipo de moneda de la tienda', example: 'USD'})
  @IsOptional()
  @IsIn(CURRENCIES, { message: `currency debe ser una de: ${CURRENCIES.join(', ')}` })
  currency?: string;

  @ApiPropertyOptional({ description: 'Monto desde el cual el envío es gratis', example: 50000 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'freeShippingThreshold debe tener hasta 2 decimales' })
  @Min(0)
  freeShippingThreshold?: number;
}
