// Módulo: agrupa el controlador y el servicio de categorías.
// Es la "caja" que después se importa en AppModule.
import { Module } from '@nestjs/common';
import { CategoriesController } from './categories.controller';
import { CategoriesService } from './categories.service';

@Module({
  controllers: [CategoriesController],
  providers: [CategoriesService],
  exports: [CategoriesService], // por si productos lo necesita más adelante
})
export class CategoriesModule {}
