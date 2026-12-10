import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsPhoneNumber, IsString, IsStrongPassword, Length, Matches, MaxLength } from 'class-validator';

const NAME_REGEX = /^[\p{L}' -]+$/u;
const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class RegisterDto {
  @ApiProperty({ example: 'Facundo' })
  @Transform(trim)
  @IsString()
  @Length(2, 50)
  @Matches(NAME_REGEX, { message: 'El nombre solo puede tener letras, espacios, apóstrofes y guiones' })
  firstName: string;

  @ApiProperty({ example: 'Acuña' })
  @Transform(trim)
  @IsString()
  @Length(2, 50)
  @Matches(NAME_REGEX, { message: 'El apellido solo puede tener letras, espacios, apóstrofes y guiones' })
  lastName: string;

  @ApiProperty({ example: 'user@example.com' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'El email no es válido' })
  email: string;

  @ApiProperty({ example: 'MiClave123', description: 'Mín. 8 caracteres, una mayúscula, una minúscula y un número' })
  @IsStrongPassword(
    { minLength: 8, minLowercase: 1, minUppercase: 1, minNumbers: 1, minSymbols: 0 },
    { message: 'La contraseña necesita al menos 8 caracteres, una mayúscula, una minúscula y un número' },
  )
  @MaxLength(72, { message: 'La contraseña no puede superar los 72 caracteres' })
  password: string;

  @ApiPropertyOptional({ example: '+5492494000000' })
  @IsOptional()
  @IsPhoneNumber('AR', { message: 'El teléfono no es válido' })
  phone?: string;
}