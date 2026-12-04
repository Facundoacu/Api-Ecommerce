// Valida que un webhook realmente venga de Mercado Pago.
//
// Sin esto, cualquiera que conozca la URL podría mandarnos un "pago aprobado" falso.
// Mercado Pago firma cada aviso con la clave secreta de tu aplicación (HMAC-SHA256):
//   cabecera x-signature:  "ts=1704908010,v1=618c85345248dd820d5fd456117c2ab2ef8eda45a0282ff693eac24131a5e839"
//   cabecera x-request-id: identificador del aviso
// Nosotros armamos el mismo texto, lo firmamos con NUESTRA copia de la clave y comparamos.
import { createHmac, timingSafeEqual } from 'crypto';

export function isValidMercadoPagoSignature(params: {
  secret: string;
  signatureHeader?: string;
  requestId?: string;
  dataId?: string;
}): boolean {
  const { secret, signatureHeader, requestId, dataId } = params;
  if (!signatureHeader || !requestId || !dataId) return false;

  // "ts=...,v1=..." -> { ts: '...', v1: '...' }
  const parts = Object.fromEntries(
    signatureHeader.split(',').map((part) => part.split('=').map((s) => s.trim()) as [string, string]),
  );
  const { ts, v1 } = parts;
  if (!ts || !v1) return false;

  // El formato exacto lo define Mercado Pago. Si el id es alfanumérico, va en minúsculas.
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${ts};`;
  const expected = createHmac('sha256', secret).update(manifest).digest('hex');

  // timingSafeEqual compara sin "cortar" en la primera diferencia: evita ataques que miden
  // cuánto tarda la comparación para ir adivinando la firma carácter por carácter.
  const a = Buffer.from(expected);
  const b = Buffer.from(v1);
  return a.length === b.length && timingSafeEqual(a, b);
}
