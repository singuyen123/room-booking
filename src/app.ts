import { VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';
import { I18nValidationPipe } from 'nestjs-i18n';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AppConfig } from './config/env';
import { ErrorMiddleware } from './middlewares/error.middleware';
import { LoggingInterceptor } from './middlewares/logging.interceptor';

/**
 * Application entry point (the project's `app.ts`). Bootstraps the NestJS
 * application: global pipes, the error filter, the logging interceptor,
 * security headers, versioning and Swagger.
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  // Route all framework logs through Winston.
  app.useLogger(app.get(WINSTON_MODULE_NEST_PROVIDER));

  const configService = app.get(ConfigService);
  const appConfig = configService.getOrThrow<AppConfig>('app');

  app.use(helmet());
  app.enableCors();

  app.setGlobalPrefix(appConfig.globalPrefix);
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  // I18nValidationPipe behaves like the standard ValidationPipe but produces
  // i18n-aware constraint messages, which ErrorMiddleware translates per request.
  app.useGlobalPipes(
    new I18nValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.useGlobalFilters(new ErrorMiddleware());
  app.useGlobalInterceptors(new LoggingInterceptor());
  app.enableShutdownHooks();

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Room Booking API')
    .setDescription(
      'RESTful API for managing a hierarchical tree of building locations ' +
        '(Building > Floor > Room) and a room booking system.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .addTag('auth', 'Authentication (login, JWT).')
    .addTag('departments', 'Manage departments.')
    .addTag('users', 'Manage users (admin only).')
    .addTag('locations', 'Manage the location hierarchy (CRUD + tree).')
    .addTag('bookings', 'Create and manage room bookings.')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup(`${appConfig.globalPrefix}/docs`, app, document);

  await app.listen(appConfig.port);
}

void bootstrap();
