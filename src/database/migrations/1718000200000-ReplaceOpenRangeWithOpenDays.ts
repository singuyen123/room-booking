import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Replaces the room availability date range (`openFrom`/`openTo`) with a
 * multi-select set of weekdays (`openDays`). Open days apply to every location
 * level; a child's open days must be a subset of its parent's (enforced in the
 * service layer). `null` means open every day.
 */
export class ReplaceOpenRangeWithOpenDays1718000200000 implements MigrationInterface {
  name = 'ReplaceOpenRangeWithOpenDays1718000200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "locations" DROP COLUMN IF EXISTS "openFrom"`);
    await queryRunner.query(`ALTER TABLE "locations" DROP COLUMN IF EXISTS "openTo"`);

    await queryRunner.query(
      `CREATE TYPE "public"."locations_open_days_enum" AS ENUM('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN')`,
    );
    await queryRunner.query(
      `ALTER TABLE "locations" ADD "openDays" "public"."locations_open_days_enum" array`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "locations" DROP COLUMN "openDays"`);
    await queryRunner.query(`DROP TYPE "public"."locations_open_days_enum"`);

    await queryRunner.query(`ALTER TABLE "locations" ADD "openTo" date`);
    await queryRunner.query(`ALTER TABLE "locations" ADD "openFrom" date`);
  }
}
