// Edita solo los datos del producto. Las variantes e imágenes tienen sus propios endpoints,
// por eso OmitType las saca y PartialType vuelve todo opcional.
import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateProductDto } from './create-product.dto';

export class UpdateProductDto extends PartialType(OmitType(CreateProductDto, ['variants', 'images'] as const)) {}
