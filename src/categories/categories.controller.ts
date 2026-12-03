// Controlador: recibe los requests HTTP, toma los datos (body, params) y llama al servicio.
// Cada método = un endpoint. La ruta base es /api/categories.
import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CategoriesService } from './categories.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@ApiTags('Categorías')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Post() // POST /api/categories
  create(@Body() dto: CreateCategoryDto) {
    return this.categoriesService.create(dto);
  }

  @Get() // GET /api/categories
  findAll() {
    return this.categoriesService.findAll();
  }

  // ParseUUIDPipe: si el id no tiene formato UUID, responde 400 sin tocar la base.
  @Get(':id') // GET /api/categories/:id
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.categoriesService.findOne(id);
  }
  @Get('slug/:slug') // GET /api/categories/slug/:slug
  findBySlug(@Param('slug') slug: string) {
    return this.categoriesService.findBySlug(slug);
  }
  @Patch(':id') // PATCH /api/categories/:id
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCategoryDto) {
    return this.categoriesService.update(id, dto);
  }

  @Delete(':id') // DELETE /api/categories/:id
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.categoriesService.remove(id);
  }
}
