import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds the departments table and replaces the free-text `locations.department`
 * column with a nullable `departmentId` foreign key referencing it. A room can
 * therefore be owned by a real department (or none). Deleting a department
 * clears ownership on its rooms (ON DELETE SET NULL).
 */
export class AddDepartmentsAndLocationOwner1718000300000 implements MigrationInterface {
  name = 'AddDepartmentsAndLocationOwner1718000300000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "departments" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "name" character varying(120) NOT NULL,
        "description" text,
        "isActive" boolean NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_departments" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_departments_name" UNIQUE ("name")
      )`);

    // Drop the old free-text ownership column (its index is dropped with it).
    await queryRunner.query(`ALTER TABLE "locations" DROP COLUMN "department"`);

    // Add the FK column + index + constraint.
    await queryRunner.query(`ALTER TABLE "locations" ADD "departmentId" uuid`);
    await queryRunner.query(
      `CREATE INDEX "IDX_locations_departmentId" ON "locations" ("departmentId")`,
    );
    await queryRunner.query(`
      ALTER TABLE "locations"
      ADD CONSTRAINT "FK_locations_department"
      FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "locations" DROP CONSTRAINT "FK_locations_department"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_locations_departmentId"`);
    await queryRunner.query(`ALTER TABLE "locations" DROP COLUMN "departmentId"`);

    await queryRunner.query(`ALTER TABLE "locations" ADD "department" character varying(100)`);
    await queryRunner.query(
      `CREATE INDEX "IDX_locations_department" ON "locations" ("department")`,
    );

    await queryRunner.query(`DROP TABLE "departments"`);
  }
}
