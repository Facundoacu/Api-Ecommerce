// Controlador: recibe los requests HTTP, toma los datos (body, params) y llama al servicio.
// Cada método = un endpoint. La ruta base es /api/categories.
import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CategoriesService } from './categories.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@ApiTags('Categorías')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Post() // POST /api/categories
  create(@Body() dto: CreateCategoryDto) {
    return this.categoriesService.create(dto);
  }

  @Public()
  @Get() // GET /api/categories
  findAll() {
    return this.categoriesService.findAll();
  }

  // ParseUUIDPipe: si el id no tiene formato UUID, responde 400 sin tocar la base.
  @Public()
  @Get(':id') // GET /api/categories/:id
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.categoriesService.findOne(id);
  }
  @Public()
  @Get('slug/:slug') // GET /api/categories/slug/:slug
  findBySlug(@Param('slug') slug: string) {
    return this.categoriesService.findBySlug(slug);
  }
  @Roles('ADMIN')
  @ApiBearerAuth()
  @Patch(':id') // PATCH /api/categories/:id
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCategoryDto) {
    return this.categoriesService.update(id, dto);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Delete(':id') // DELETE /api/categories/:id
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.categoriesService.remove(id);
  }
}
