// Rutas de órdenes.
//   Cliente (logueado):  crear, ver las suyas, cancelar las pendientes.
//   Admin:               ver todas y cambiar el estado.
// Las rutas "me/..." van ANTES que ":id" y tienen otra cantidad de segmentos, así no se pisan.
import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';
import { CreateOrderDto } from './dto/create-order.dto';
import { QueryOrdersDto } from './dto/query-orders.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { OrdersService } from './orders.service';

@ApiTags('Órdenes')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  // ---------- cliente

  @Post()
  @ApiOperation({ summary: 'Crea una orden a partir de mi carrito' })
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateOrderDto) {
    return this.ordersService.create(user.sub, dto);
  }

  @Get('me')
  @ApiOperation({ summary: 'Mis órdenes' })
  findMine(@CurrentUser() user: JwtPayload, @Query() query: QueryOrdersDto) {
    return this.ordersService.findMine(user.sub, query);
  }

  @Get('me/:id')
  @ApiOperation({ summary: 'Detalle de una orden mía' })
  findMineById(@CurrentUser() user: JwtPayload, @Param('id', ParseUUIDPipe) id: string) {
    return this.ordersService.findMineById(user.sub, id);
  }

  @Post('me/:id/cancel')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cancela una orden mía pendiente de pago (devuelve el stock)' })
  cancelMine(@CurrentUser() user: JwtPayload, @Param('id', ParseUUIDPipe) id: string) {
    return this.ordersService.cancelMine(user.sub, id);
  }

  // ---------- admin

  @Roles('ADMIN')
  @Get()
  @ApiOperation({ summary: '[Admin] Todas las órdenes (filtro opcional por estado)' })
  findAll(@Query() query: QueryOrdersDto) {
    return this.ordersService.findAll(query);
  }

  @Roles('ADMIN')
  @Get(':id')
  @ApiOperation({ summary: '[Admin] Detalle de una orden, con los datos del cliente' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.ordersService.findOne(id);
  }

  @Roles('ADMIN')
  @Patch(':id/status')
  @ApiOperation({ summary: '[Admin] Cambia el estado (PAID → PREPARING → SHIPPED → DELIVERED)' })
  updateStatus(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateOrderStatusDto) {
    return this.ordersService.updateStatus(id, dto.status);
  }
}
