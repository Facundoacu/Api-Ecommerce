// Rutas: GET y PATCH /api/store-settings. Sin :id, porque hay una sola configuración.
import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UpdateStoreSettingsDto } from './dto/update-store-settings.dto';
import { StoreSettingsService } from './store-settings.service';

@ApiTags('Configuración de la tienda')
@Controller('store-settings')
export class StoreSettingsController {
  constructor(private readonly storeSettingsService: StoreSettingsService) {}

  @Get()
  @ApiOperation({ summary: 'Devuelve la configuración (la crea con valores por defecto si no existe)' })
  get() {
    return this.storeSettingsService.get();
  }

  @Patch()
  @ApiOperation({ summary: 'Actualiza solo los campos que se manden' })
  update(@Body() dto: UpdateStoreSettingsDto) {
    return this.storeSettingsService.update(dto);
  }
}
