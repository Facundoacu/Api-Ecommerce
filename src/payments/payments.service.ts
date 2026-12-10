// Pagos con Mercado Pago (Checkout Pro).
//
// Flujo completo:
//  1. El cliente crea una orden (PENDING) y pide pagarla -> createCheckout()
//  2. Creamos una "preferencia" en Mercado Pago y le devolvemos el link al checkout.
//  3. El cliente paga en la página de Mercado Pago (no en la nuestra: nunca vemos la tarjeta).
//  4. Mercado Pago nos avisa por webhook -> handlePaymentNotification()
//  5. Consultamos el pago a la API de Mercado Pago (NO le creemos al aviso) y,
//     si está aprobado y el monto coincide, la orden pasa a PAID.
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import MercadoPagoConfig, { Payment, Preference } from 'mercadopago';
import { Prisma } from '../generated/prisma/client';
import { PaymentStatus } from '../generated/prisma/enums';
import { OrdersService } from '../orders/orders.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly preferences: Preference;
  private readonly mpPayments: Payment;
  private readonly publicUrl?: string;
  private readonly frontendUrl: string;
  private readonly paymentMinutes: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly ordersService: OrdersService,
    config: ConfigService,
  ) {
    // El Access Token identifica a TU cuenta de Mercado Pago. Vive en el .env, nunca en el código.
    const client = new MercadoPagoConfig({
      accessToken: config.getOrThrow<string>('MP_ACCESS_TOKEN'),
      options: { timeout: 10_000 },
    });
    this.preferences = new Preference(client);
    this.mpPayments = new Payment(client);
    this.publicUrl = config.get<string>('API_PUBLIC_URL')?.replace(/\/$/, '') || undefined;
    // A dónde vuelve el cliente después de pagar: la página del frontend (la primera si hay varias).
    this.frontendUrl = (config.get<string>('FRONTEND_URL') ?? 'http://localhost:5173').split(',')[0].replace(/\/$/, '');
    this.paymentMinutes = Number(config.get('ORDER_PAYMENT_MINUTES', 30));

    if (!this.publicUrl) {
      this.logger.warn('API_PUBLIC_URL está vacía: Mercado Pago no va a poder avisar los pagos (webhook).');
    }
  }

  // ------------------------------------------------------------------ 1) checkout

  async createCheckout(userId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, userId },
      include: { items: true, user: { select: { email: true } } },
    });
    if (!order) throw new NotFoundException('La orden no existe');
    if (order.status !== 'PENDING') {
      throw new BadRequestException(
        order.status === 'CANCELLED'
          ? 'Esta orden se canceló porque venció el plazo de pago (o la cancelaste). Podés volver a comprar los mismos productos.'
          : 'Esta orden ya está pagada.',
      );
    }

    const expiresAt = new Date(order.createdAt.getTime() + this.paymentMinutes * 60_000);
    if (expiresAt <= new Date()) {
      throw new BadRequestException('Venció el plazo para pagar esta orden. Podés volver a comprar los mismos productos.');
    }

    const settings = await this.prisma.storeSettings.findUnique({ where: { id: 1 } });
    const currency = settings?.currency ?? 'ARS';

    // Los precios salen de la ORDEN (la "foto" guardada), nunca de lo que mande el cliente.
    const items = order.items.map((item) => ({
      id: item.sku,
      title: `${item.productName} - ${item.variantName}`,
      quantity: item.quantity,
      unit_price: item.unitPrice.toNumber(),
      currency_id: currency,
    }));
    if (order.shippingCost.gt(0)) {
      items.push({ id: 'ENVIO', title: 'Envío', quantity: 1, unit_price: order.shippingCost.toNumber(), currency_id: currency });
    }

    const preference = await this.preferences.create({
      body: {
        items,
        payer: { email: order.user.email },
        // external_reference: el dato que nos devuelve Mercado Pago para saber a QUÉ orden corresponde el pago.
        external_reference: order.id,
        // La preferencia vence junto con la orden: después de eso Mercado Pago no acepta el pago.
        expires: true,
        expiration_date_to: expiresAt.toISOString(),
        statement_descriptor: settings?.name.slice(0, 22), // lo que aparece en el resumen de la tarjeta
        // Webhook: Mercado Pago avisa a la API (por eso necesita la URL pública de ngrok)
        ...(this.publicUrl && { notification_url: `${this.publicUrl}/api/payments/webhook` }),
        // Vuelta del cliente: a la página de resultado del FRONTEND. Mercado Pago le agrega a la URL
        // datos como ?status=approved&external_reference=<id de la orden>.
        back_urls: {
          success: `${this.frontendUrl}/compra/resultado`,
          failure: `${this.frontendUrl}/compra/resultado`,
          pending: `${this.frontendUrl}/compra/resultado`,
        },
        // auto_return (volver solo, sin que el cliente toque "Volver al sitio") solo se acepta con
        // direcciones https. Con http://localhost el cliente vuelve con el botón de Mercado Pago.
        ...(this.frontendUrl.startsWith('https://') && { auto_return: 'approved' }),
      },
    });

    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      total: order.total,
      preferenceId: preference.id,
      checkoutUrl: preference.init_point, // el link que abre el cliente para pagar
      expiresAt,
    };
  }

  // ------------------------------------------------------------------ 2) webhook

  async handlePaymentNotification(paymentId: string) {
    // Nunca confiar en el contenido del aviso: se consulta el pago real a la API de Mercado Pago.
    const mpPayment = await this.mpPayments.get({ id: paymentId });
    const orderId = mpPayment.external_reference;
    if (!orderId) {
      this.logger.warn(`Pago ${paymentId} sin external_reference: no es de esta tienda, se ignora`);
      return;
    }

    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) {
      this.logger.warn(`Pago ${paymentId} apunta a una orden inexistente (${orderId})`);
      return;
    }

    const status = this.mapStatus(mpPayment.status);
    const externalId = String(mpPayment.id);
    const amount = new Prisma.Decimal(mpPayment.transaction_amount ?? 0);

    // IDEMPOTENCIA: Mercado Pago puede mandar el mismo aviso varias veces.
    // externalId es @unique: el primer aviso crea el pago, los siguientes solo lo actualizan.
    await this.prisma.payment.upsert({
      where: { externalId },
      update: { status, rawResponse: this.toJson(mpPayment) },
      create: {
        orderId: order.id,
        provider: 'MERCADOPAGO',
        status,
        amount,
        externalId,
        rawResponse: this.toJson(mpPayment),
      },
    });
    this.logger.log(`Pago ${externalId} de la orden #${order.orderNumber}: ${mpPayment.status}`);

    if (status !== 'APPROVED') return; // rechazado o pendiente: la orden sigue PENDING y puede reintentar

    if (order.status === 'CANCELLED') {
      // Pasa si el pago se aprueba justo después de que la orden venció. Hay que devolver la plata.
      this.logger.error(`¡Pago aprobado de la orden #${order.orderNumber} que ya estaba CANCELADA! Requiere devolución.`);
      return;
    }
    if (order.status !== 'PENDING') return; // ya estaba pagada: aviso repetido, no hay nada que hacer

    // El monto pagado tiene que ser EXACTAMENTE el total de la orden.
    if (!amount.equals(order.total)) {
      this.logger.error(`Monto distinto en la orden #${order.orderNumber}: pagó ${amount.toString()}, total ${order.total.toString()}`);
      return;
    }

    try {
      await this.ordersService.changeStatus(order.id, 'PAID');
      this.logger.log(`Orden #${order.orderNumber} PAGADA`);
    } catch (error) {
      // Dos avisos simultáneos: el otro ya la marcó como pagada.
      if (error instanceof ConflictException || error instanceof BadRequestException) return;
      throw error;
    }
  }

  // ------------------------------------------------------------------ helpers

  // Estados de Mercado Pago -> estados de nuestra tabla Payment.
  private mapStatus(mpStatus?: string): PaymentStatus {
    switch (mpStatus) {
      case 'approved':
        return 'APPROVED';
      case 'rejected':
        return 'REJECTED';
      case 'cancelled':
        return 'CANCELLED';
      case 'refunded':
      case 'charged_back':
        return 'REFUNDED';
      default: // pending, in_process, authorized, in_mediation
        return 'PENDING';
    }
  }

  private toJson(value: unknown): Prisma.InputJsonValue {
    return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
  }
}
