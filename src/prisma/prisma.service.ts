// La conexión a la base. Extiende PrismaClient, así que tiene todos los métodos:
// this.prisma.category.findMany(), this.prisma.product.create(), etc.
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    // Desde Prisma 7 la conexión la maneja un "adapter": acá, el driver "pg" de PostgreSQL.
    super({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  }

  // Nest llama a esto al arrancar: si la base no responde, la app falla de entrada y no en la primera consulta.
  async onModuleInit() {
    await this.$connect();
  }

  // ...y a esto al apagarse, para cerrar las conexiones abiertas.
  async onModuleDestroy() {
    await this.$disconnect();
  }
}
