// Rutas: GET y PATCH /api/store-settings. Sin :id, porque hay una sola configuración.
import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UpdateStoreSettingsDto } from './dto/update-store-settings.dto';
import { StoreSettingsService } from './store-settings.service';

@ApiTags('Configuración de la tienda')
@Controller('store-settings')
export class StoreSettingsController {
  constructor(private readonly storeSettingsService: StoreSettingsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Devuelve la configuración (la crea con valores por defecto si no existe)' })
  get() {
    return this.storeSettingsService.get();
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Patch()
  @ApiOperation({ summary: 'Actualiza solo los campos que se manden' })
  update(@Body() dto: UpdateStoreSettingsDto) {
    return this.storeSettingsService.update(dto);
  }
}
