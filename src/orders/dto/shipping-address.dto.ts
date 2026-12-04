// Dirección de envío. Se guarda como una "foto" (JSON) dentro de la orden:
// si después el usuario cambia su dirección, las órdenes viejas no se modifican.
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class ShippingAddressDto {
  @ApiProperty({ example: 'Av. España' })
  @Transform(trim)
  @IsString()
  @Length(2, 100)
  street: string;

  @ApiProperty({ example: '1234' })
  @Transform(trim)
  @IsString()
  @Length(1, 10)
  number: string;

  @ApiPropertyOptional({ example: '3B' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(20)
  apartment?: string;

  @ApiProperty({ example: 'Tandil' })
  @Transform(trim)
  @IsString()
  @Length(2, 60)
  city: string;

  @ApiProperty({ example: 'Buenos Aires' })
  @Transform(trim)
  @IsString()
  @Length(2, 60)
  province: string;

  @ApiProperty({ example: '7000', description: 'Código postal (viejo "7000" o nuevo "B7000ABC")' })
  @Transform(trim)
  @Matches(/^[A-Za-z0-9]{4,8}$/, { message: 'El código postal no es válido' })
  postalCode: string;

  @ApiPropertyOptional({ example: 'Timbre 3B, dejar en portería' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  notes?: string;
}
