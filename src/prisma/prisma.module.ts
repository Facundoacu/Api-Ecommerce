// @Global: cualquier módulo puede inyectar PrismaService sin importar PrismaModule.
// Hay una sola instancia, o sea, un solo pool de conexiones para toda la app.
import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
