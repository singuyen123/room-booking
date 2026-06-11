import { Test } from '@nestjs/testing';
import { ILocation, LocationType, WeekDay } from '../interfaces/models/location.interface';
import { LOCATION_REPOSITORY } from '../interfaces/repositories/location.repository.interface';
import { LocationService } from './location.service';
import { BusinessRuleException } from '../utils/helpers';

/**
 * Unit tests for the hierarchy invariants in LocationService. The repository is
 * mocked behind its interface token, so no database is required.
 */
describe('LocationService', () => {
  let service: LocationService;
  const repo = {
    save: jest.fn((x) => Promise.resolve({ id: 'generated-id', ...x })),
    findById: jest.fn(),
    findSelfAndAncestors: jest.fn().mockResolvedValue([]),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [LocationService, { provide: LOCATION_REPOSITORY, useValue: repo }],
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
