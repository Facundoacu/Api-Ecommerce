// Seed: carga los datos iniciales que la app necesita para arrancar.
// Se corre con:  npm run db:seed
//
// ¿Por qué el admin se crea acá y no con POST /api/auth/register?
// Porque el registro SIEMPRE crea clientes (CUSTOMER). Si la API dejara elegir el rol,
// cualquiera podría registrarse como ADMIN. El primer admin se crea "desde adentro".
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';
import { PrismaClient } from '../src/generated/prisma/client';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error('Faltan ADMIN_EMAIL y ADMIN_PASSWORD en el .env');
  }

  // upsert: si el admin ya existe no lo duplica, así el seed se puede correr varias veces.
  const admin = await prisma.user.upsert({
    where: { email },
    update: { role: 'ADMIN', isActive: true },
    create: {
      email,
      passwordHash: await bcrypt.hash(password, 10),
      firstName: 'Admin',
      lastName: 'Tienda',
      role: 'ADMIN',
    },
  });
  console.log(`✔ Admin listo: ${admin.email}`);

  // Configuración de la tienda por defecto (si todavía no existe).
  await prisma.storeSettings.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, name: 'Mi Tienda', currency: 'ARS', shippingCost: 0 },
  });
  console.log('✔ Configuración de la tienda lista');
}

main()
  .catch((error) => {
    console.error('✘ Error en el seed:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
