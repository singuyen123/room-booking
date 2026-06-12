import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WinstonModule } from 'nest-winston';
import { buildTypeOrmOptions } from './config/database';
import {
  DatabaseConfig,
  envValidationSchema,
  loadConfiguration,
  LoggingConfig,
} from './config/env';
import { buildWinstonOptions } from './config/logger';
import { HealthController } from './controllers/health.controller';
import { AuthMiddleware } from './middlewares/auth.middleware';
import { CorrelationMiddleware } from './middlewares/correlation.middleware';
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

    // Feature modules (routers).
    DepartmentRoutesModule,
    UserRoutesModule,
    LocationRoutesModule,
    BookingRoutesModule,
  ],
  controllers: [HealthController],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // CorrelationMiddleware must run first so every downstream log (including
    // the auth middleware's) is tagged with the request's correlation id.
    consumer.apply(CorrelationMiddleware, AuthMiddleware).forRoutes('*');
  }
}
