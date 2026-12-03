// Lo que va ADENTRO del token. Cualquiera puede leerlo (no está encriptado, solo firmado),
// así que nunca se pone información sensible: nada de contraseñas ni datos personales.
import { Role } from '../generated/prisma/enums';

export interface JwtPayload {
  sub: string; // "subject": el id del usuario (nombre estándar del JWT)
  email: string;
  role: Role;
}
