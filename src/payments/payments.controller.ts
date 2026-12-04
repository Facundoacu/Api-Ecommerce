import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Logger,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiExcludeEndpoint, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';
import { PaymentsService } from './payments.service';
import { isValidMercadoPagoSignature } from './webhook-signature';

// Forma del aviso de Mercado Pago: { "type": "payment", "action": "payment.updated", "data": { "id": "123" } }
interface MercadoPagoNotification {
  type?: string;
  action?: string;
  data?: { id?: string | number };
}

@ApiTags('Pagos')
@Controller('payments')
export class PaymentsController {
  private readonly logger = new Logger(PaymentsController.name);
  private readonly webhookSecret?: string;

  constructor(
    private readonly paymentsService: PaymentsService,
    config: ConfigService,
  ) {
    this.webhookSecret = config.get<string>('MP_WEBHOOK_SECRET') || undefined;
  }

  @ApiBearerAuth()
  @Post('orders/:orderId/checkout')
  @ApiOperation({ summary: 'Genera el link de pago de Mercado Pago para una orden mía pendiente' })
  checkout(@CurrentUser() user: JwtPayload, @Param('orderId', ParseUUIDPipe) orderId: string) {
    return this.paymentsService.createCheckout(user.sub, orderId);
  }

  // Lo llama MERCADO PAGO (no el cliente): por eso es @Public y no aparece en Swagger.
  // Responde 200 rápido; si responde error, Mercado Pago reintenta el aviso más tarde.
  @Public()
  @Post('webhook')
  @HttpCode(200)
  @ApiExcludeEndpoint()
  async webhook(
    @Body() body: MercadoPagoNotification,
    @Query() query: Record<string, string>,
    @Headers('x-signature') signature?: string,
    @Headers('x-request-id') requestId?: string,
  ) {
    const type = body?.type ?? query.type ?? query.topic;
    const dataId = String(body?.data?.id ?? query['data.id'] ?? query.id ?? '');

    if (this.webhookSecret) {
      const valid = isValidMercadoPagoSignature({
        secret: this.webhookSecret,
        signatureHeader: signature,
        requestId,
        dataId: query['data.id'] ?? dataId,
      });
      if (!valid) {
        this.logger.warn(`Webhook con firma inválida (data.id=${dataId})`);
        throw new UnauthorizedException('Firma inválida');
      }
    }

    // Solo nos interesan los avisos de pagos. Al resto le respondemos 200 para que no reintente.
    if (type !== 'payment' || !dataId) return { received: true };

    await this.paymentsService.handlePaymentNotification(dataId);
    return { received: true };
  }

  // A donde vuelve el cliente después de pagar (back_urls). Cuando haya frontend,
  // estas URLs van a apuntar a páginas de la tienda en lugar de a la API.
  @Public()
  @Get('return/:result')
  @ApiExcludeEndpoint()
  paymentReturn(@Param('result') result: string, @Query('external_reference') orderId?: string) {
    const messages: Record<string, string> = {
      success: '¡Pago aprobado! Gracias por tu compra.',
      pending: 'Tu pago está en proceso. Te avisamos cuando se acredite.',
      failure: 'El pago no se pudo completar. Podés intentarlo de nuevo.',
    };
    return { result, orderId, message: messages[result] ?? 'Resultado desconocido' };
  }
}
