// @Roles('ADMIN'): solo los usuarios con ese rol pueden usar la ruta.
// SetMetadata "pega" la información en la ruta; después el RolesGuard la lee.
import { SetMetadata } from '@nestjs/common';
import { Role } from '../../generated/prisma/enums';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
