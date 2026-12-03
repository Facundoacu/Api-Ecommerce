// Rutas de productos. Las rutas FIJAS (slug/..., variants/..., images/...) tienen 2 segmentos
// y ":id" tiene 1, así que no se pisan entre sí.
import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CreateImageDto } from './dto/create-image.dto';
import { CreateProductDto } from './dto/create-product.dto';
import { CreateVariantDto } from './dto/create-variant.dto';
import { QueryProductsDto } from './dto/query-products.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { UpdateVariantDto } from './dto/update-variant.dto';
import { ProductsService } from './products.service';

@ApiTags('Productos')
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  // ---------- productos

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Post()
  @ApiOperation({ summary: 'Crea un producto con sus variantes e imágenes' })
  create(@Body() dto: CreateProductDto) {
    return this.productsService.create(dto);
  }

  @Public()
  @Get()
  @ApiOperation({ summary: 'Lista productos activos con filtros y paginación' })
  findAll(@Query() query: QueryProductsDto) {
    return this.productsService.findAll(query);
  }

  @Public()
  @Get('slug/:slug')
  @ApiOperation({ summary: 'Detalle público de un producto por su slug' })
  findBySlug(@Param('slug') slug: string) {
    return this.productsService.findBySlug(slug);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get(':id')
  @ApiOperation({ summary: 'Detalle de un producto por ID (incluye variantes inactivas)' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.productsService.findOne(id);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Patch(':id')
  @ApiOperation({ summary: 'Edita los datos del producto (no variantes ni imágenes)' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateProductDto) {
    return this.productsService.update(id, dto);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Delete(':id')
  @ApiOperation({ summary: 'Borra el producto con sus variantes e imágenes' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.productsService.remove(id);
  }

  // ---------- variantes

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Post(':id/variants')
  @ApiOperation({ summary: 'Agrega una variante a un producto' })
  addVariant(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CreateVariantDto) {
    return this.productsService.addVariant(id, dto);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Patch('variants/:variantId')
  @ApiOperation({ summary: 'Edita una variante (precio, stock, etc.)' })
  updateVariant(@Param('variantId', ParseUUIDPipe) variantId: string, @Body() dto: UpdateVariantDto) {
    return this.productsService.updateVariant(variantId, dto);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Delete('variants/:variantId')
  @ApiOperation({ summary: 'Borra una variante (no se puede borrar la única)' })
  removeVariant(@Param('variantId', ParseUUIDPipe) variantId: string) {
    return this.productsService.removeVariant(variantId);
  }

  // ---------- imágenes

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Post(':id/images')
  @ApiOperation({ summary: 'Agrega una imagen a un producto' })
  addImage(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CreateImageDto) {
    return this.productsService.addImage(id, dto);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Delete('images/:imageId')
  @ApiOperation({ summary: 'Borra una imagen' })
  removeImage(@Param('imageId', ParseUUIDPipe) imageId: string) {
    return this.productsService.removeImage(imageId);
  }
}
