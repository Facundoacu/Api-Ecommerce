// Guard de AUTENTICACIÓN (¿quién sos?): corre antes de CADA ruta.
// Un guard decide si el request sigue (true) o se corta (excepción). Es el "patovica" de la puerta.
import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { JwtPayload } from '../jwt-payload.interface';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector, // lee la metadata que dejan @Public() y @Roles()
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // 1) Si la ruta (o su controlador) tiene @Public(), pasa sin token.
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(), // el método: @Get(), @Post()...
      context.getClass(), // el controlador entero
    ]);
    if (isPublic) return true;

    // 2) Sacar el token de la cabecera "Authorization: Bearer <token>".
    const request = context.switchToHttp().getRequest<Request & { user?: JwtPayload }>();
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    if (type !== 'Bearer' || !token) {
      throw new UnauthorizedException('Falta el token de acceso');
    }

    // 3) Verificar la firma y que no haya expirado. Si alguien modificó el token, la firma no coincide.
    try {
      request.user = await this.jwtService.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException('Token inválido o expirado');
    }
    return true;
  }
}
