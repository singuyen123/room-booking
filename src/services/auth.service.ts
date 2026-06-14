import { Inject, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { I18nService } from 'nestjs-i18n';
import * as bcrypt from 'bcryptjs';
import { LoginDto } from '../dto/auth.dto';
import { AuthConfig } from '../config/env';
import {
  IUserRepository,
  USER_REPOSITORY,
} from '../interfaces/repositories/user.repository.interface';
import { IAuthService, LoginResult } from '../interfaces/services/auth.service.interface';
import { JwtPayload } from '../middlewares/jwt-auth.guard';

/**
 * Authentication: verifies credentials against the stored bcrypt hash and
 * issues a signed JWT carrying the user's id, email and role.
 */
@Injectable()
export class AuthService implements IAuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @Inject(USER_REPOSITORY) private readonly userRepository: IUserRepository,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly i18n: I18nService,
  ) {}

  async login(dto: LoginDto): Promise<LoginResult> {
    const user = await this.userRepository.findByEmailWithPassword(dto.email);
    const passwordOk = user ? await bcrypt.compare(dto.password, user.password) : false;
    if (!user || !passwordOk) {
      // Same message for unknown email and wrong password (no user enumeration).
      throw new UnauthorizedException(this.i18n.translate('auth.invalidCredentials'));
    }
    if (!user.isActive) {
      throw new UnauthorizedException(this.i18n.translate('auth.inactiveAccount'));
    }

    const payload: JwtPayload = { sub: user.id, email: user.email, role: user.role };
    const accessToken = await this.jwtService.signAsync(payload);
    const { jwtExpiresIn } = this.configService.getOrThrow<AuthConfig>('auth');

    this.logger.log(`User ${user.email} logged in (${user.role}).`);
    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: jwtExpiresIn,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        departmentId: user.departmentId,
      },
    };
  }
}
