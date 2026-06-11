import 'dotenv/config';
import { DataSource, DataSourceOptions } from 'typeorm';
import { DatabaseConfig } from './env';

/**
 * Standalone TypeORM DataSource for the CLI (migration generate/run) plus a
 * factory that builds the runtime TypeORM options from validated config.
 * Both share the same connection settings so migrations and the running app
 * target an identical schema.
 */
export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: parseInt(process.env.DB_PORT ?? '5432', 10),
  username: process.env.DB_USERNAME ?? 'postgres',
  password: process.env.DB_PASSWORD ?? 'postgres',
  database: process.env.DB_NAME ?? 'room_booking',
  entities: [__dirname + '/../models/*.model{.ts,.js}'],
  migrations: [__dirname + '/../database/migrations/*{.ts,.js}'],
  synchronize: false,
  logging: process.env.DB_LOGGING === 'true',
};

/** Build runtime TypeORM module options from the typed database config. */
export const buildTypeOrmOptions = (db: DatabaseConfig): DataSourceOptions => ({
  type: 'postgres',
  host: db.host,
  port: db.port,
  username: db.username,
  password: db.password,
  database: db.name,
  entities: [__dirname + '/../models/*.model{.ts,.js}'],
  migrations: [__dirname + '/../database/migrations/*{.ts,.js}'],
  synchronize: db.synchronize,
  logging: db.logging,
});

const dataSource = new DataSource(dataSourceOptions);
export default dataSource;
