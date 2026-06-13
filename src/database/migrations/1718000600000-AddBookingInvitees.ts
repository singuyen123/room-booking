import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds the bookings.invitees column: a list of invited attendee email
 * addresses. Each invitee is notified when the booking is created.
 */
export class AddBookingInvitees1718000600000 implements MigrationInterface {
  name = 'AddBookingInvitees1718000600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD "invitees" character varying(320) array NOT NULL DEFAULT '{}'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "bookings" DROP COLUMN "invitees"`);
  }
}
