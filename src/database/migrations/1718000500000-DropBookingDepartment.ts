import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Drops the bookings.department free-text column. A booking's department is no
 * longer an input: the rule is now enforced by checking that the booking user
 * belongs to the room's owning department (see BookingService).
 */
export class DropBookingDepartment1718000500000 implements MigrationInterface {
  name = 'DropBookingDepartment1718000500000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "bookings" DROP COLUMN "department"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD "department" character varying(100) NOT NULL DEFAULT ''`,
    );
    await queryRunner.query(`ALTER TABLE "bookings" ALTER COLUMN "department" DROP DEFAULT`);
  }
}
