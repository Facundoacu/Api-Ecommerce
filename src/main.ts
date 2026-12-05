// Punto de entrada: es lo primero que se ejecuta al correr "npm run start:dev".
// Crea la app de NestJS, le agrega las protecciones y la pone a escuchar en un puerto.
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { join } from 'path';
import { AppModule } from './app.module';
import { UPLOADS_DIR } from './uploads/uploads.controller';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // helmet agrega cabeceras HTTP de seguridad (contra clickjacking, sniffing, etc.).
  app.use(helmet());

  // CORS: el navegador bloquea por seguridad que una página (localhost:5173) llame a una API
  // de OTRO origen (localhost:3000). Acá le decimos qué orígenes están permitidos.
  // Solo se permite el frontend: cualquier otra página web queda bloqueada.
  app.enableCors({
    origin: (process.env.FRONTEND_URL ?? 'http://localhost:5173').split(','),
  });

  // Imágenes subidas: se sirven como archivos estáticos en http://localhost:3000/uploads/<archivo>
  // (fuera de /api). Cross-Origin-Resource-Policy: helmet por defecto solo deja usar los archivos
  // en la misma página de la API; esta cabecera permite mostrarlos en el frontend (otro origen).
  app.useStaticAssets(join(process.cwd(), UPLOADS_DIR), {
    prefix: `/${UPLOADS_DIR}/`,
    setHeaders: (res) => res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'),
  });

  // Todas las rutas empiezan con /api  ->  GET /api/categories
  app.setGlobalPrefix('api');

  // Valida automáticamente los DTO en cada request.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,            // borra los campos que no están en el DTO
      forbidNonWhitelisted: true, // ...y si mandan campos de más, responde 400
      transform: true,            // convierte el JSON en una instancia del DTO ("5" -> 5 si el tipo es number)
    }),
  );

  // Swagger: documentación interactiva en http://localhost:3000/docs
  const config = new DocumentBuilder()
    .setTitle('E-commerce API')
    .setDescription('API REST de e-commerce genérica')
    .setVersion('0.1.0')
    .addBearerAuth() // agrega el botón "Authorize" para pegar el token
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config), {
    swaggerOptions: { persistAuthorization: true }, // el token no se pierde al recargar la página
  });

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`API en http://localhost:${port}/api  |  Docs en http://localhost:${port}/docs`);
}

void bootstrap();
