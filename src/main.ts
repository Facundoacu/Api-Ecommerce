// Punto de entrada: es lo primero que se ejecuta al correr "npm run start:dev".
// Crea la app de NestJS, le agrega las protecciones y la pone a escuchar en un puerto.
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // helmet agrega cabeceras HTTP de seguridad (contra clickjacking, sniffing, etc.).
  app.use(helmet());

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
