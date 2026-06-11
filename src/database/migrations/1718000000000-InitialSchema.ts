import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Initial schema: location hierarchy (with closure table) and bookings.
 *
 * The `locations_closure` table and its columns (`id_ancestor`, `id_descendant`)
 * follow TypeORM's closure-table naming convention so the TreeRepository works
 * against this hand-written schema exactly as it would against a synchronised one.
 */
export class InitialSchema1718000000000 implements MigrationInterface {
  name = 'InitialSchema1718000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);

    await queryRunner.query(
      `CREATE TYPE "public"."locations_type_enum" AS ENUM('BUILDING', 'FLOOR', 'ROOM')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."bookings_status_enum" AS ENUM('CONFIRMED', 'CANCELLED')`,
    );

    await queryRunner.query(`
      CREATE TABLE "locations" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "name" character varying(150) NOT NULL,
        "type" "public"."locations_type_enum" NOT NULL,
        "description" text,
        "capacity" integer,
        "openTime" time,
        "closeTime" time,
        "department" character varying(100),
        "isActive" boolean NOT NULL DEFAULT true,
        "parentId" uuid,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_locations" PRIMARY KEY ("id")
      )`);
    await queryRunner.query(`CREATE INDEX "IDX_locations_type" ON "locations" ("type")`);
    await queryRunner.query(
      `CREATE INDEX "IDX_locations_department" ON "locations" ("department")`,
    );

    await queryRunner.query(`
      CREATE TABLE "locations_closure" (
        "id_ancestor" uuid NOT NULL,
        "id_descendant" uuid NOT NULL,
        CONSTRAINT "PK_locations_closure" PRIMARY KEY ("id_ancestor", "id_descendant")
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_locations_closure_ancestor" ON "locations_closure" ("id_ancestor")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_locations_closure_descendant" ON "locations_closure" ("id_descendant")`,
    );

    await queryRunner.query(`
      CREATE TABLE "bookings" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "roomId" uuid NOT NULL,
        "title" character varying(200) NOT NULL,
        "organizer" character varying(150) NOT NULL,
        "department" character varying(100) NOT NULL,
        "attendeesCount" integer NOT NULL,
        "startTime" TIMESTAMP WITH TIME ZONE NOT NULL,
        "endTime" TIMESTAMP WITH TIME ZONE NOT NULL,
        "status" "public"."bookings_status_enum" NOT NULL DEFAULT 'CONFIRMED',
        "notes" text,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_bookings" PRIMARY KEY ("id")
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_bookings_room_window" ON "bookings" ("roomId", "startTime", "endTime")`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_bookings_status" ON "bookings" ("status")`);

    // Foreign keys.
    await queryRunner.query(`
      ALTER TABLE "locations"
      ADD CONSTRAINT "FK_locations_parent"
      FOREIGN KEY ("parentId") REFERENCES "locations"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`
      ALTER TABLE "locations_closure"
      ADD CONSTRAINT "FK_locations_closure_ancestor"
      FOREIGN KEY ("id_ancestor") REFERENCES "locations"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`
      ALTER TABLE "locations_closure"
      ADD CONSTRAINT "FK_locations_closure_descendant"
      FOREIGN KEY ("id_descendant") REFERENCES "locations"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`
      ALTER TABLE "bookings"
      ADD CONSTRAINT "FK_bookings_room"
      FOREIGN KEY ("roomId") REFERENCES "locations"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "bookings" DROP CONSTRAINT "FK_bookings_room"`);
    await queryRunner.query(
      `ALTER TABLE "locations_closure" DROP CONSTRAINT "FK_locations_closure_descendant"`,
    );
    await queryRunner.query(
      `ALTER TABLE "locations_closure" DROP CONSTRAINT "FK_locations_closure_ancestor"`,
    );
    await queryRunner.query(`ALTER TABLE "locations" DROP CONSTRAINT "FK_locations_parent"`);

    await queryRunner.query(`DROP TABLE "bookings"`);
    await queryRunner.query(`DROP TABLE "locations_closure"`);
    await queryRunner.query(`DROP TABLE "locations"`);

    await queryRunner.query(`DROP TYPE "public"."bookings_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."locations_type_enum"`);
  }
}
