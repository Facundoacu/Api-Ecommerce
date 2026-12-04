// Módulo raíz: junta todos los módulos de la app.
// Cada vez que crees un módulo nuevo (productos, carrito...), lo agregás en "imports".
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CategoriesModule } from './categories/categories.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProductsModule } from './products/products.module';
import { StoreSettingsModule } from './store-settings/store-settings.module';
import { AuthModule } from './auth/auth.module';
import { CartModule } from './cart/cart.module';
import { OrdersModule } from './orders/orders.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }), // lee el .env y lo deja disponible en toda la app
    PrismaModule,
    CategoriesModule,
    ProductsModule,
    StoreSettingsModule,
    AuthModule,
    CartModule,
    OrdersModule,
  ],
})
export class AppModule {}
