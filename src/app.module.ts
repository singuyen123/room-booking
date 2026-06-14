import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WinstonModule } from 'nest-winston';
import { AcceptLanguageResolver, I18nModule } from 'nestjs-i18n';
import * as path from 'path';
import { buildTypeOrmOptions } from './config/database';
import {
  AuthConfig,
  DatabaseConfig,
  envValidationSchema,
  loadConfiguration,
  LoggingConfig,
} from './config/env';
import { buildWinstonOptions } from './config/logger';
import { HealthController } from './controllers/health.controller';
import { CorrelationMiddleware } from './middlewares/correlation.middleware';
import { JwtAuthGuard } from './middlewares/jwt-auth.guard';
import { RolesGuard } from './middlewares/roles.guard';
import { AuthRoutesModule } from './routes/auth.routes';
import { DepartmentRoutesModule } from './routes/department.routes';
import { UserRoutesModule } from './routes/user.routes';
import { LocationRoutesModule } from './routes/location.routes';
import { BookingRoutesModule } from './routes/booking.routes';

@Module({
  imports: [
    // Global, validated configuration.
    ConfigModule.forRoot({
      isGlobal: true,
      load: [loadConfiguration],
      validationSchema: envValidationSchema,
      validationOptions: { abortEarly: false },
    }),

    // Internationalisation (English + Vietnamese). Language is resolved from
    // the `Accept-Language` header, falling back to English.
    I18nModule.forRoot({
      fallbackLanguage: 'en',
      loaderOptions: {
        path: path.join(__dirname, 'i18n'),
        watch: true,
      },
      resolvers: [AcceptLanguageResolver],
    }),

    // Application-wide Winston logger.
    WinstonModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const logging = config.getOrThrow<LoggingConfig>('logging');
        return buildWinstonOptions(logging.level, logging.dir);
      },
    }),

    // Database connection.
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        ...buildTypeOrmOptions(config.getOrThrow<DatabaseConfig>('database')),
        autoLoadEntities: true,
      }),
    }),

    // Global JWT (used by the auth service to sign and the guard to verify).
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const auth = config.getOrThrow<AuthConfig>('auth');
        return { secret: auth.jwtSecret, signOptions: { expiresIn: auth.jwtExpiresIn } };
      },
    }),

    // Feature modules (routers).
    AuthRoutesModule,
    DepartmentRoutesModule,
    UserRoutesModule,
    LocationRoutesModule,
    BookingRoutesModule,
  ],
  controllers: [HealthController],
  providers: [
    // Order matters: authenticate first, then authorize by role.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // Establish the per-request correlation id before anything else runs.
    consumer.apply(CorrelationMiddleware).forRoutes('*');
  }
}
