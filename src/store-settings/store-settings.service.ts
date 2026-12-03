// Servicio de la configuración de la tienda.
// Hay UNA sola fila (id = 1): por eso no hay "crear" ni "borrar", solo leer y editar.
import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateStoreSettingsDto } from './dto/update-store-settings.dto';

const SETTINGS_ID = 1;

@Injectable()
export class StoreSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  // upsert = "update si existe, create si no".
  // update: {} -> si ya existe, no cambia nada y la devuelve tal cual.
  // create     -> la primera vez, la crea con valores por defecto.
  get() {
    return this.prisma.storeSettings.upsert({
      where: { id: SETTINGS_ID },
      update: {},
      create: { id: SETTINGS_ID, name: 'Mi Tienda', currency: 'ARS', shippingCost: 0 },
    });
  }

  async update(dto: UpdateStoreSettingsDto) {
    const current = await this.get();

    // Regla de negocio: el envío gratis no puede empezar por debajo del costo de envío.
    // Si en el PATCH viene uno solo de los dos, se compara contra el valor ya guardado.
    // (Los Decimal de Prisma no son number: por eso .toNumber())
    const shippingCost = dto.shippingCost ?? current.shippingCost.toNumber();
    const threshold =
      dto.freeShippingThreshold !== undefined
        ? dto.freeShippingThreshold
        : current.freeShippingThreshold?.toNumber() ?? null;

    if (threshold !== null && threshold < shippingCost) {
      throw new BadRequestException(
        `El envío gratis (desde $${threshold}) no puede ser menor al costo de envío ($${shippingCost})`,
      );
    }

    return this.prisma.storeSettings.update({ where: { id: SETTINGS_ID }, data: dto });
  }
}
