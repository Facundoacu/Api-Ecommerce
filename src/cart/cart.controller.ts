// Rutas del carrito. Ninguna es @Public ni @Roles: alcanza con estar logueado (cualquier rol).
// El usuario sale del token con @CurrentUser(); nunca viaja en la URL ni en el body.
import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';
import { CartService } from './cart.service';
import { AddCartItemDto } from './dto/add-cart-item.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';

@ApiTags('Carrito')
@ApiBearerAuth() // en Swagger, todas las rutas de este controlador mandan el token
@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get() // GET /api/cart
  @ApiOperation({ summary: 'Mi carrito, con subtotales y total' })
  getCart(@CurrentUser() user: JwtPayload) {
    return this.cartService.getCart(user.sub);
  }

  @Post('items') // POST /api/cart/items
  @ApiOperation({ summary: 'Agrega una variante (si ya está, suma la cantidad)' })
  addItem(@CurrentUser() user: JwtPayload, @Body() dto: AddCartItemDto) {
    return this.cartService.addItem(user.sub, dto);
  }

  @Patch('items/:itemId') // PATCH /api/cart/items/:itemId
  @ApiOperation({ summary: 'Cambia la cantidad de un ítem' })
  updateItem(
    @CurrentUser() user: JwtPayload,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: UpdateCartItemDto,
  ) {
    return this.cartService.updateItem(user.sub, itemId, dto);
  }

  @Delete('items/:itemId') // DELETE /api/cart/items/:itemId
  @ApiOperation({ summary: 'Quita un ítem del carrito' })
  removeItem(@CurrentUser() user: JwtPayload, @Param('itemId', ParseUUIDPipe) itemId: string) {
    return this.cartService.removeItem(user.sub, itemId);
  }

  @Delete() // DELETE /api/cart
  @ApiOperation({ summary: 'Vacía el carrito' })
  clear(@CurrentUser() user: JwtPayload) {
    return this.cartService.clear(user.sub);
  }
}
