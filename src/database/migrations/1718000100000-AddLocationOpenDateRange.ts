import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds the room availability date range (`openFrom`, `openTo`) to locations.
 * These DATE columns bound the calendar period during which a ROOM is bookable,
 * complementing the daily `openTime`/`closeTime` operating hours.
 */
export class AddLocationOpenDateRange1718000100000 implements MigrationInterface {
  name = 'AddLocationOpenDateRange1718000100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "locations" ADD "openFrom" date`);
    await queryRunner.query(`ALTER TABLE "locations" ADD "openTo" date`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "locations" DROP COLUMN "openTo"`);
    await queryRunner.query(`ALTER TABLE "locations" DROP COLUMN "openFrom"`);
  }
}
