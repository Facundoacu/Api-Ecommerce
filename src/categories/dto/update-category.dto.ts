// PartialType copia el DTO de creación pero con todos los campos opcionales.
// Así, al editar, mandás solo lo que cambia (PATCH) sin repetir las reglas.
import { PartialType } from '@nestjs/swagger';
import { CreateCategoryDto } from './create-category.dto';

export class UpdateCategoryDto extends PartialType(CreateCategoryDto) {}
