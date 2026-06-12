import { Module } from '@nestjs/common';
import { AuthController } from '../controllers/auth.controller';
import { AUTH_SERVICE } from '../interfaces/services/auth.service.interface';
import { AuthService } from '../services/auth.service';
import { UserRoutesModule } from './user.routes';

/**
 * Auth feature wiring. Reuses the exported USER_REPOSITORY for credential
 * lookup; the global JwtModule (registered in AppModule) provides JwtService.
 */
@Module({
  imports: [UserRoutesModule],
  controllers: [AuthController],
  providers: [{ provide: AUTH_SERVICE, useClass: AuthService }],
})
export class AuthRoutesModule {}
