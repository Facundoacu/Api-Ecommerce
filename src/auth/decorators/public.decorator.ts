// @Public(): marca una ruta como abierta (no pide token).
// Como el JwtAuthGuard es GLOBAL, todas las rutas están protegidas por defecto;
// este decorador es la excepción. Es más seguro así: si te olvidás de marcar algo, queda cerrado.
import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
