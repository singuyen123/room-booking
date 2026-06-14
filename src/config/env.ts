import * as Joi from 'joi';

/**
 * Typed application configuration and environment validation.
 *
 * `loadConfiguration` is consumed by `@nestjs/config` (`load: [...]`) to expose
 * a strongly-typed config object; `envValidationSchema` makes the app fail fast
 * on misconfiguration.
 */

export interface AppConfig {
  env: string;
  port: number;
  globalPrefix: string;
  /** IANA timezone the business operates in; booking open-days and operating
   * hours are evaluated against this zone (room times are local wall-clock). */
  timezone: string;
}

export interface DatabaseConfig {
  host: string;
  port: number;
  username: string;
  password: string;
  name: string;
  synchronize: boolean;
  logging: boolean;
}

export interface LoggingConfig {
  level: string;
  dir: string;
}

export interface AuthConfig {
  jwtSecret: string;
  jwtExpiresIn: string;
}

export interface Configuration {
  app: AppConfig;
  database: DatabaseConfig;
  logging: LoggingConfig;
  auth: AuthConfig;
}

export const loadConfiguration = (): Configuration => ({
  app: {
    env: process.env.NODE_ENV ?? 'development',
    port: parseInt(process.env.APP_PORT ?? '3000', 10),
    globalPrefix: process.env.APP_GLOBAL_PREFIX ?? 'api',
    timezone: process.env.APP_TIMEZONE ?? 'Asia/Ho_Chi_Minh',
  },
  database: {
    host: process.env.DB_HOST ?? 'localhost',
    port: parseInt(process.env.DB_PORT ?? '5432', 10),
    username: process.env.DB_USERNAME ?? 'postgres',
    password: process.env.DB_PASSWORD ?? 'postgres',
    name: process.env.DB_NAME ?? 'room_booking',
    synchronize: process.env.DB_SYNCHRONIZE === 'true',
    logging: process.env.DB_LOGGING === 'true',
  },
  logging: {
    level: process.env.LOG_LEVEL ?? 'info',
    dir: process.env.LOG_DIR ?? 'logs',
  },
  auth: {
    jwtSecret: process.env.JWT_SECRET ?? 'change-me-in-production',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '1d',
  },
});

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'production', 'test').default('development'),
  APP_PORT: Joi.number().default(3000),
  APP_GLOBAL_PREFIX: Joi.string().default('api'),
  APP_TIMEZONE: Joi.string()
    .default('Asia/Ho_Chi_Minh')
    .custom((value: string, helpers) => {
      try {
        // Throws RangeError for an unknown IANA timezone — fail fast on boot.
        Intl.DateTimeFormat('en-US', { timeZone: value });
        return value;
      } catch {
        return helpers.error('any.invalid');
      }
    }, 'IANA timezone'),

  DB_HOST: Joi.string().default('localhost'),
  DB_PORT: Joi.number().default(5432),
  DB_USERNAME: Joi.string().required(),
  DB_PASSWORD: Joi.string().allow('').required(),
  DB_NAME: Joi.string().required(),
  DB_SYNCHRONIZE: Joi.boolean().default(false),
  DB_LOGGING: Joi.boolean().default(false),

  LOG_LEVEL: Joi.string().valid('error', 'warn', 'info', 'debug', 'verbose').default('info'),
  LOG_DIR: Joi.string().default('logs'),

  JWT_SECRET: Joi.string().min(16).required(),
  JWT_EXPIRES_IN: Joi.string().default('1d'),
});
