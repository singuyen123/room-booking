import { Test } from '@nestjs/testing';
import { I18nService } from 'nestjs-i18n';
import { ILocation, LocationType, WeekDay } from '../interfaces/models/location.interface';
import { LOCATION_REPOSITORY } from '../interfaces/repositories/location.repository.interface';
import { DEPARTMENT_REPOSITORY } from '../interfaces/repositories/department.repository.interface';
import { LocationService } from './location.service';
import { BusinessRuleException } from '../utils/helpers';

/** Mock translator: returns the key so assertions stay language-independent. */
const i18nMock = { translate: (key: string) => key } as unknown as I18nService;

/**
 * Unit tests for the hierarchy invariants in LocationService. The repositories
 * are mocked behind their interface tokens, so no database is required.
 */
describe('LocationService', () => {
  let service: LocationService;
  const repo = {
    save: jest.fn((x) => Promise.resolve({ id: 'generated-id', ...x })),
    findById: jest.fn(),
    findSelfAndAncestors: jest.fn().mockResolvedValue([]),
    findDirectChildren: jest.fn().mockResolvedValue([]),
  };
  const departmentRepo = {
    findById: jest.fn().mockResolvedValue({ id: 'dept-1', name: 'Engineering' }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    repo.findSelfAndAncestors.mockResolvedValue([]);
    repo.findDirectChildren.mockResolvedValue([]);
    const moduleRef = await Test.createTestingModule({
      providers: [
        LocationService,
        { provide: LOCATION_REPOSITORY, useValue: repo },
        { provide: DEPARTMENT_REPOSITORY, useValue: departmentRepo },
        { provide: I18nService, useValue: i18nMock },
      ],
    }).compile();
    service = moduleRef.get(LocationService);
  });

  it('creates a BUILDING with no parent', async () => {
    const result = await service.create({ name: 'HQ', type: LocationType.BUILDING });
    expect(result.id).toBe('generated-id');
    expect(repo.save).toHaveBeenCalled();
  });

  it('rejects a BUILDING that has a parent', async () => {
    await expect(
      service.create({ name: 'HQ', type: LocationType.BUILDING, parentId: 'x' }),
    ).rejects.toBeInstanceOf(BusinessRuleException);
  });

  it('rejects a FLOOR without a parent', async () => {
    await expect(service.create({ name: 'F1', type: LocationType.FLOOR })).rejects.toBeInstanceOf(
      BusinessRuleException,
    );
  });

  it('rejects a ROOM placed under a BUILDING (wrong parent type)', async () => {
    repo.findById.mockResolvedValueOnce({ id: 'b1', type: LocationType.BUILDING } as ILocation);
    await expect(
      service.create({ name: 'R1', type: LocationType.ROOM, parentId: 'b1', capacity: 4 }),
    ).rejects.toBeInstanceOf(BusinessRuleException);
  });

  it('creates a ROOM nested under another ROOM (n-level)', async () => {
    repo.findById.mockResolvedValueOnce({ id: 'r1', type: LocationType.ROOM } as ILocation);
    const result = await service.create({
      name: 'Pod inside Hall',
      type: LocationType.ROOM,
      parentId: 'r1',
      capacity: 2,
    });
    expect(result.id).toBe('generated-id');
    expect(result.parentId).toBe('r1');
  });

  it('rejects a child ROOM whose capacity overflows the parent ROOM total', async () => {
    // Parent room holds 10; an existing child already takes 8.
    repo.findById.mockResolvedValueOnce({
      id: 'r1',
      type: LocationType.ROOM,
      name: 'Hall',
      capacity: 10,
    } as ILocation);
    repo.findDirectChildren.mockResolvedValueOnce([{ id: 'c1', capacity: 8 } as ILocation]);

    await expect(
      service.create({ name: 'Pod', type: LocationType.ROOM, parentId: 'r1', capacity: 5 }),
    ).rejects.toBeInstanceOf(BusinessRuleException);
  });

  it('accepts a child ROOM whose capacity fits within the parent ROOM total', async () => {
    repo.findById.mockResolvedValueOnce({
      id: 'r1',
      type: LocationType.ROOM,
      name: 'Hall',
      capacity: 10,
    } as ILocation);
    repo.findDirectChildren.mockResolvedValueOnce([{ id: 'c1', capacity: 4 } as ILocation]);

    const result = await service.create({
      name: 'Pod',
      type: LocationType.ROOM,
      parentId: 'r1',
      capacity: 5,
    });
    expect(result.capacity).toBe(5);
  });

  it('rejects reducing a ROOM capacity below the total of its children', async () => {
    repo.findById.mockResolvedValueOnce({
      id: 'r1',
      type: LocationType.ROOM,
      capacity: 10,
      parentId: null,
    } as ILocation);
    repo.findDirectChildren.mockResolvedValueOnce([
      { id: 'c1', capacity: 6 } as ILocation,
      { id: 'c2', capacity: 3 } as ILocation,
    ]);

    await expect(service.update('r1', { capacity: 5 })).rejects.toBeInstanceOf(
      BusinessRuleException,
    );
  });

  it('rejects a ROOM without capacity', async () => {
    repo.findById.mockResolvedValueOnce({ id: 'f1', type: LocationType.FLOOR } as ILocation);
    await expect(
      service.create({ name: 'R1', type: LocationType.ROOM, parentId: 'f1' }),
    ).rejects.toBeInstanceOf(BusinessRuleException);
  });

  it('creates a valid ROOM under a FLOOR', async () => {
    repo.findById.mockResolvedValueOnce({ id: 'f1', type: LocationType.FLOOR } as ILocation);
    const result = await service.create({
      name: 'R1',
      type: LocationType.ROOM,
      parentId: 'f1',
      capacity: 8,
      openTime: '08:00',
      closeTime: '18:00',
    });
    expect(result.openTime).toBe('08:00:00');
    expect(result.capacity).toBe(8);
  });

  it('rejects open days that exceed the parent open days', async () => {
    repo.findById.mockResolvedValueOnce({ id: 'f1', type: LocationType.FLOOR } as ILocation);
    repo.findSelfAndAncestors.mockResolvedValueOnce([
      { openDays: [WeekDay.MON, WeekDay.TUE] } as ILocation,
    ]);
    await expect(
      service.create({
        name: 'R1',
        type: LocationType.ROOM,
        parentId: 'f1',
        capacity: 8,
        openDays: [WeekDay.MON, WeekDay.WED], // WED not allowed by parent
      }),
    ).rejects.toBeInstanceOf(BusinessRuleException);
  });

  it('accepts open days that are a subset of the parent open days', async () => {
    repo.findById.mockResolvedValueOnce({ id: 'f1', type: LocationType.FLOOR } as ILocation);
    repo.findSelfAndAncestors.mockResolvedValueOnce([
      { openDays: [WeekDay.MON, WeekDay.TUE, WeekDay.WED] } as ILocation,
    ]);
    const result = await service.create({
      name: 'R1',
      type: LocationType.ROOM,
      parentId: 'f1',
      capacity: 8,
      openDays: [WeekDay.MON, WeekDay.TUE],
    });
    expect(result.openDays).toEqual([WeekDay.MON, WeekDay.TUE]);
  });
});
