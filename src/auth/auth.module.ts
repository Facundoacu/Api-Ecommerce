import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';

@Module({
  imports: [
    // registerAsync: espera a que ConfigService haya leído el .env antes de configurar el JWT.
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'), // si falta en el .env, la app no arranca
        signOptions: { expiresIn: Number(config.get('JWT_EXPIRES_IN', 3600)) }, // en segundos
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    // APP_GUARD = guards GLOBALES: se aplican a todas las rutas de la app, en este orden.
    { provide: APP_GUARD, useClass: JwtAuthGuard }, // 1º ¿quién sos?
    { provide: APP_GUARD, useClass: RolesGuard }, // 2º ¿tenés permiso?
  ],
})
export class AuthModule {}
