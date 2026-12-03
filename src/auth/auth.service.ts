// Servicio de autenticación: registro y login.
// La contraseña NUNCA se guarda ni se devuelve: se guarda su hash (bcrypt).
import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtPayload } from './jwt-payload.interface';

// Costo de bcrypt: cuántas vueltas hace el algoritmo. 10 ≈ 100 ms por hash.
const SALT_ROUNDS = 10;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const { password, ...data } = dto;
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS); // "MiClave123" -> "$2b$10$..."

    try {
      // "return await" (y no solo "return"): así, si Prisma falla, el error cae en el catch de abajo.
      return await this.prisma.user.create({
        data: { ...data, passwordHash },
        omit: { passwordHash: true }, // nunca devolver el hash en la respuesta
      });
    } catch (error) {
      // P2002 = se violó un campo @unique (acá, el email).
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Ya existe una cuenta con ese email'); // 409
      }
      throw error;
    }
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });

    // Un solo chequeo y un solo mensaje para los tres casos (email inexistente, usuario
    // desactivado o contraseña incorrecta): así no se revela qué emails están registrados.
    if (!user || !user.isActive || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Email o contraseña incorrectos'); // 401
    }

    // El token lleva el id, el email y el rol. Se firma con JWT_SECRET: si alguien lo modifica
    // (por ejemplo, cambia "CUSTOMER" por "ADMIN"), la firma deja de coincidir y el guard lo rechaza.
    const payload: JwtPayload = { sub: user.id, email: user.email, role: user.role };
    const accessToken = await this.jwtService.signAsync(payload);

    const { passwordHash, ...safeUser } = user;
    return { accessToken, tokenType: 'Bearer', user: safeUser };
  }

  // Datos del usuario logueado. Se buscan en la base (y no solo en el token)
  // para devolver la info actualizada y cortar si la cuenta fue desactivada.
  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      omit: { passwordHash: true },
    });
    if (!user || !user.isActive) throw new UnauthorizedException('La cuenta no existe o está desactivada');
    return user;
  }
}
