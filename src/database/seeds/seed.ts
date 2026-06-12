import * as bcrypt from 'bcryptjs';
import dataSource from '../../config/database';
import { LocationType, WeekDay } from '../../interfaces/models/location.interface';
import { UserRole } from '../../interfaces/models/user.interface';
import { Department } from '../../models/department.model';
import { Location } from '../../models/location.model';
import { User } from '../../models/user.model';

const WEEKDAYS = [WeekDay.MON, WeekDay.TUE, WeekDay.WED, WeekDay.THU, WeekDay.FRI];

/**
 * Idempotent-ish seed script: populates a small but representative hierarchy
 *
 *   HQ Building
 *   ├── Ground Floor
 *   │   ├── Lobby Meeting Room  (cap 6, 08:00–18:00)
 *   │   └── Boardroom           (cap 20, 07:00–20:00, Executive-only)
 *   └── First Floor
 *       ├── Engineering Room A  (cap 12, 08:00–19:00, Engineering-only)
 *       └── Focus Pod 1         (cap 2, 24h)
 *
 * Run with: `npm run seed`
 */
async function run(): Promise<void> {
  await dataSource.initialize();
  const treeRepo = dataSource.getTreeRepository(Location);

  const existing = await treeRepo.count();
  if (existing > 0) {
    // eslint-disable-next-line no-console
    console.log(`Locations table already has ${existing} rows; skipping seed.`);
    await dataSource.destroy();
    return;
  }

  const save = (data: Partial<Location>) => treeRepo.save(treeRepo.create(data));

  // Departments that can own rooms.
  const deptRepo = dataSource.getRepository(Department);
  const saveDept = (data: Partial<Department>) => deptRepo.save(deptRepo.create(data));
  const executive = await saveDept({ name: 'Executive' });
  const engineering = await saveDept({ name: 'Engineering' });

  // A sample admin user (password is stored hashed).
  const userRepo = dataSource.getRepository(User);
  await userRepo.save(
    userRepo.create({
      name: 'Admin User',
      email: 'admin@acme.com',
      phone: '+84 901 234 567',
      password: await bcrypt.hash('Password123', 10),
      departmentId: engineering.id,
      role: UserRole.ADMIN,
    }),
  );

  // Building open Mon–Fri; descendants must stay within these days.
  const building = await save({
    name: 'HQ Building',
    type: LocationType.BUILDING,
    openDays: WEEKDAYS,
  });

  // Ground floor inherits the building's days (null = inherit).
  const ground = await save({ name: 'Ground Floor', type: LocationType.FLOOR, parent: building });
  // First floor narrows to Mon–Wed.
  const first = await save({
    name: 'First Floor',
    type: LocationType.FLOOR,
    parent: building,
    openDays: [WeekDay.MON, WeekDay.TUE, WeekDay.WED],
  });

  await save({
    name: 'Lobby Meeting Room',
    type: LocationType.ROOM,
    parent: ground,
    capacity: 6,
    openTime: '08:00:00',
    closeTime: '18:00:00',
  });
  await save({
    name: 'Boardroom',
    type: LocationType.ROOM,
    parent: ground,
    capacity: 20,
    openTime: '07:00:00',
    closeTime: '20:00:00',
    departmentId: executive.id,
  });
  await save({
    name: 'Engineering Room A',
    type: LocationType.ROOM,
    parent: first,
    capacity: 12,
    openTime: '08:00:00',
    closeTime: '19:00:00',
    departmentId: engineering.id,
    openDays: [WeekDay.MON, WeekDay.TUE], // subset of First Floor's Mon–Wed
  });
  await save({
    name: 'Focus Pod 1',
    type: LocationType.ROOM,
    parent: first,
    capacity: 2,
  });

  // eslint-disable-next-line no-console
  console.log('Seed complete: 2 departments, 1 user, 1 building, 2 floors, 4 rooms.');
  await dataSource.destroy();
}

run().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Seed failed:', err);
  process.exit(1);
});
