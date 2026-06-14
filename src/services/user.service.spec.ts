import { ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { I18nService } from 'nestjs-i18n';
import * as bcrypt from 'bcryptjs';
import { DEPARTMENT_REPOSITORY } from '../interfaces/repositories/department.repository.interface';
import { USER_REPOSITORY } from '../interfaces/repositories/user.repository.interface';
import { UserRole } from '../interfaces/models/user.interface';
import { UserService } from './user.service';

/** Mock translator: returns the key so assertions stay language-independent. */
const i18nMock = { translate: (key: string) => key } as unknown as I18nService;

/**
 * Unit tests for UserService. Repositories are mocked behind their tokens, so
 * no database is required. bcrypt runs for real to verify hashing.
 */
describe('UserService', () => {
  let service: UserService;
  const repo = {
    create: jest.fn((data) => Promise.resolve({ id: 'u1', ...data, password: undefined })),
    findByEmail: jest.fn().mockResolvedValue(null),
    findById: jest.fn(),
  };
  const departmentRepo = { findById: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    repo.findByEmail.mockResolvedValue(null);
    const moduleRef = await Test.createTestingModule({
      providers: [
        UserService,
        { provide: USER_REPOSITORY, useValue: repo },
        { provide: DEPARTMENT_REPOSITORY, useValue: departmentRepo },
        { provide: I18nService, useValue: i18nMock },
      ],
    }).compile();
    service = moduleRef.get(UserService);
  });

  it('hashes the password before persisting and defaults the role', async () => {
    await service.create({ name: 'Jane', email: 'jane@acme.com', password: 'Password123' });

    expect(repo.create).toHaveBeenCalledTimes(1);
    const data = repo.create.mock.calls[0][0];
    expect(data.password).not.toBe('Password123');
    expect(await bcrypt.compare('Password123', data.password)).toBe(true);
    expect(data.role).toBe(UserRole.MEMBER);
  });

  it('rejects a duplicate email', async () => {
    repo.findByEmail.mockResolvedValueOnce({ id: 'existing', email: 'jane@acme.com' });
    await expect(
      service.create({ name: 'Jane', email: 'jane@acme.com', password: 'Password123' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(repo.create).not.toHaveBeenCalled();
  });
});
