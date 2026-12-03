// @CurrentUser(): en un controlador, te da el usuario logueado (el contenido del token).
//   me(@CurrentUser() user: JwtPayload) { ... }
// El JwtAuthGuard lo dejó guardado en request.user; acá solo lo sacamos de ahí.
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { JwtPayload } from '../jwt-payload.interface';

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): JwtPayload => {
  const request = ctx.switchToHttp().getRequest<{ user: JwtPayload }>();
  return request.user;
});
