import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { I18nService } from 'nestjs-i18n';
import { CreateLocationDto, FindLocationsQueryDto, UpdateLocationDto } from '../dto/location.dto';
import {
  ALLOWED_PARENT_TYPES,
  ILocation,
  LocationType,
  WeekDay,
} from '../interfaces/models/location.interface';
import {
  ILocationRepository,
  LOCATION_REPOSITORY,
} from '../interfaces/repositories/location.repository.interface';
import {
  DEPARTMENT_REPOSITORY,
  IDepartmentRepository,
} from '../interfaces/repositories/department.repository.interface';
import {
  ILocationService,
  RemoveLocationResult,
} from '../interfaces/services/location.service.interface';
import {
  BusinessRuleException,
  daysNotIn,
  effectiveOpenDays,
  normaliseOpenDays,
  normaliseTime,
  timeToSeconds,
} from '../utils/helpers';
import { LogExecutionTime } from '../utils/log-execution-time.decorator';

/**
 * Business logic for the location hierarchy. Enforces the structural invariants
 * of the BUILDING > FLOOR > ROOM hierarchy that the database cannot express
 * (including the open-days subset rule), and delegates all persistence to
 * {@link ILocationRepository}.
 */
@Injectable()
export class LocationService implements ILocationService {
  private readonly logger = new Logger(LocationService.name);

  constructor(
    @Inject(LOCATION_REPOSITORY) private readonly repository: ILocationRepository,
    @Inject(DEPARTMENT_REPOSITORY) private readonly departmentRepository: IDepartmentRepository,
    private readonly i18n: I18nService,
  ) {}

  @LogExecutionTime()
  async create(dto: CreateLocationDto): Promise<ILocation> {
    const parent = await this.resolveAndValidateParent(dto.type, dto.parentId);
    this.validateTypeAttributes(dto.type, dto);

    const openDays = dto.openDays ? normaliseOpenDays(dto.openDays) : null;
    await this.assertWithinParentOpenDays(openDays, parent);
    await this.assertCapacityWithinParent(dto.capacity ?? null, parent, null);
    await this.assertDepartmentExists(dto.departmentId);

    const saved = await this.repository.save({
      name: dto.name,
      type: dto.type,
      description: dto.description ?? null,
      capacity: dto.capacity ?? null,
      openTime: dto.openTime ? normaliseTime(dto.openTime) : null,
      closeTime: dto.closeTime ? normaliseTime(dto.closeTime) : null,
      openDays,
      departmentId: dto.departmentId ?? null,
      isActive: dto.isActive ?? true,
      parentId: parent?.id ?? null,
      parent: parent ?? null,
    });

    this.logger.log(`Created ${saved.type} "${saved.name}" (${saved.id})`);
    return saved;
  }

  @LogExecutionTime()
  async findTree(rootId?: string): Promise<ILocation[]> {
    if (rootId) {
      const root = await this.getOrThrow(rootId);
      return [await this.repository.findSubtree(root)];
    }
    return this.repository.findTrees();
  }

  @LogExecutionTime()
  findAll(query: FindLocationsQueryDto): Promise<ILocation[]> {
    return this.repository.findMany(query);
  }

  @LogExecutionTime()
  async findOne(id: string): Promise<ILocation> {
    const location = await this.getOrThrow(id);
    location.children = await this.repository.findDirectChildren(location);
    return location;
  }

  @LogExecutionTime()
  async update(id: string, dto: UpdateLocationDto): Promise<ILocation> {
    const location = await this.getOrThrow(id);

    if (dto.name !== undefined) location.name = dto.name;
    if (dto.description !== undefined) location.description = dto.description;
    if (dto.isActive !== undefined) location.isActive = dto.isActive;

    // Room-only attributes.
    const touchesRoomAttrs =
      dto.capacity !== undefined ||
      dto.openTime !== undefined ||
      dto.closeTime !== undefined ||
      dto.departmentId !== undefined;

    if (touchesRoomAttrs && location.type !== LocationType.ROOM) {
      throw new BusinessRuleException(
        this.i18n.translate('location.roomOnlyAttrsUpdate', { args: { type: location.type } }),
      );
    }

    if (dto.capacity !== undefined) {
      const parent = location.parentId ? await this.repository.findById(location.parentId) : null;
      await this.assertCapacityWithinParent(dto.capacity, parent, location.id);
      await this.assertCapacityCoversChildren(location, dto.capacity);
      location.capacity = dto.capacity;
    }
    if (dto.departmentId !== undefined) {
      await this.assertDepartmentExists(dto.departmentId);
      location.departmentId = dto.departmentId;
    }
    if (dto.openTime !== undefined) location.openTime = normaliseTime(dto.openTime);
    if (dto.closeTime !== undefined) location.closeTime = normaliseTime(dto.closeTime);

    if (location.openTime && location.closeTime) {
      this.assertTimeOrder(location.openTime, location.closeTime);
    }

    // Open days (allowed on any level) must stay within the parent's open days
    // and must not exclude any day a descendant is already open on.
    if (dto.openDays !== undefined) {
      const newDays = normaliseOpenDays(dto.openDays);
      const parent = location.parentId ? await this.repository.findById(location.parentId) : null;
      await this.assertWithinParentOpenDays(newDays, parent);
      await this.assertDescendantsWithinOpenDays(location, newDays);
      location.openDays = newDays;
    }

    const saved = await this.repository.save(location);
    this.logger.log(`Updated location ${saved.id}`);
    return saved;
  }

  @LogExecutionTime()
  async remove(id: string): Promise<RemoveLocationResult> {
    const location = await this.getOrThrow(id);
    const descendantCount = await this.repository.countDescendants(location);
    // countDescendants includes the node itself.
    const deletedDescendants = Math.max(descendantCount - 1, 0);

    await this.repository.remove(location);
    this.logger.warn(`Deleted location ${id} along with ${deletedDescendants} descendant(s).`);
    return { id, deletedDescendants };
  }

  /** Load a single node or throw 404. */
  private async getOrThrow(id: string): Promise<ILocation> {
    const location = await this.repository.findById(id);
    if (!location) {
      throw new NotFoundException(this.i18n.translate('location.notFound', { args: { id } }));
    }
    return location;
  }

  /** Validate that the requested type may be placed under the given parent. */
  private async resolveAndValidateParent(
    type: LocationType,
    parentId?: string,
  ): Promise<ILocation | null> {
    const allowedParentTypes = ALLOWED_PARENT_TYPES[type];

    if (allowedParentTypes.length === 0) {
      if (parentId) {
        throw new BusinessRuleException(
          this.i18n.translate('location.rootNoParent', { args: { type } }),
        );
      }
      return null;
    }

    const allowed = allowedParentTypes.join(this.i18n.translate('common.or'));
    if (!parentId) {
      throw new BusinessRuleException(
        this.i18n.translate('location.parentRequired', { args: { type, allowed } }),
      );
    }

    const parent = await this.repository.findById(parentId);
    if (!parent) {
      throw new NotFoundException(
        this.i18n.translate('location.parentNotFound', { args: { id: parentId } }),
      );
    }
    if (!allowedParentTypes.includes(parent.type)) {
      throw new BusinessRuleException(
        this.i18n.translate('location.parentWrongType', {
          args: { type, allowed, id: parentId, parentType: parent.type },
        }),
      );
    }
    return parent;
  }

  /**
   * A location may only be open on days its parent is also open. `childDays` of
   * `null` (open every day) is allowed only when the parent is unrestricted.
   */
  /** Ensure a referenced owning department exists (when one is provided). */
  private async assertDepartmentExists(departmentId?: string): Promise<void> {
    if (!departmentId) {
      return;
    }
    const department = await this.departmentRepository.findById(departmentId);
    if (!department) {
      throw new NotFoundException(
        this.i18n.translate('department.notFound', { args: { id: departmentId } }),
      );
    }
  }

  private async assertWithinParentOpenDays(
    childDays: WeekDay[] | null,
    parent: ILocation | null,
  ): Promise<void> {
    if (!parent) {
      return; // Root node: no upper bound.
    }
    const parentEffective = effectiveOpenDays(await this.repository.findSelfAndAncestors(parent));
    if (parentEffective === null) {
      return; // Parent open every day: any child is within bounds.
    }
    // A child open "every day" (null) would exceed a restricted parent.
    const days = childDays ?? null;
    if (days === null) {
      throw new BusinessRuleException(
        this.i18n.translate('location.openDaysMustSpecify', {
          args: { parentDays: parentEffective.join(', ') },
        }),
      );
    }
    const extra = daysNotIn(days, parentEffective);
    if (extra.length > 0) {
      throw new BusinessRuleException(
        this.i18n.translate('location.openDaysExceedParent', {
          args: { extra: extra.join(', '), parentDays: parentEffective.join(', ') },
        }),
      );
    }
  }

  /**
   * When narrowing a node's open days, ensure no descendant is left open on a
   * day the node is now closed (which would break the subset invariant).
   */
  private async assertDescendantsWithinOpenDays(
    node: ILocation,
    newDays: WeekDay[],
  ): Promise<void> {
    const subtree = await this.repository.findSubtree(node);
    for (const descendant of this.flattenDescendants(subtree)) {
      if (descendant.openDays && descendant.openDays.length > 0) {
        const extra = daysNotIn(descendant.openDays, newDays);
        if (extra.length > 0) {
          throw new BusinessRuleException(
            this.i18n.translate('location.openDaysDescendant', {
              args: {
                newDays: newDays.join(', '),
                name: descendant.name,
                descDays: descendant.openDays.join(', '),
              },
            }),
          );
        }
      }
    }
  }

  /** Flatten all descendants (excluding the root) of a loaded subtree. */
  private flattenDescendants(root: ILocation): ILocation[] {
    const out: ILocation[] = [];
    const walk = (node: ILocation): void => {
      for (const child of node.children ?? []) {
        out.push(child);
        walk(child);
      }
    };
    walk(root);
    return out;
  }

  /** Enforce room-only attributes are present for rooms and absent otherwise. */
  private validateTypeAttributes(type: LocationType, dto: CreateLocationDto): void {
    if (type === LocationType.ROOM) {
      if (dto.capacity === undefined || dto.capacity === null) {
        throw new BusinessRuleException(this.i18n.translate('location.roomNeedsCapacity'));
      }
      const hasOpen = !!dto.openTime;
      const hasClose = !!dto.closeTime;
      if (hasOpen !== hasClose) {
        throw new BusinessRuleException(this.i18n.translate('location.openCloseTogether'));
      }
      if (hasOpen && hasClose) {
        this.assertTimeOrder(normaliseTime(dto.openTime!), normaliseTime(dto.closeTime!));
      }
      return;
    }

    const offenders: string[] = [];
    if (dto.capacity !== undefined) offenders.push('capacity');
    if (dto.openTime !== undefined) offenders.push('openTime');
    if (dto.closeTime !== undefined) offenders.push('closeTime');
    if (dto.departmentId !== undefined) offenders.push('departmentId');
    if (offenders.length > 0) {
      throw new BadRequestException(
        this.i18n.translate('location.roomOnlyAttrsCreate', {
          args: { attrs: offenders.join(', ') },
        }),
      );
    }
  }

  /**
   * The combined capacity of a node's direct children may not exceed the node's
   * own capacity. Checked from the parent's perspective when a child is created
   * or its capacity grows. No-op when the parent or child has no capacity.
   */
  private async assertCapacityWithinParent(
    childCapacity: number | null,
    parent: ILocation | null,
    excludeChildId: string | null,
  ): Promise<void> {
    if (parent == null || parent.capacity == null || childCapacity == null) {
      return;
    }
    const siblings = await this.repository.findDirectChildren(parent);
    const siblingsTotal = siblings
      .filter((c) => c.id !== excludeChildId)
      .reduce((sum, c) => sum + (c.capacity ?? 0), 0);
    const total = siblingsTotal + childCapacity;
    if (total > parent.capacity) {
      throw new BusinessRuleException(
        this.i18n.translate('location.capacityExceedsParent', {
          args: { total, parent: parent.name, parentCapacity: parent.capacity },
        }),
      );
    }
  }

  /**
   * When a node's capacity is reduced it must remain at least the combined
   * capacity of its direct children.
   */
  private async assertCapacityCoversChildren(
    node: ILocation,
    newCapacity: number | null,
  ): Promise<void> {
    if (newCapacity == null) {
      return;
    }
    const children = await this.repository.findDirectChildren(node);
    const childrenTotal = children.reduce((sum, c) => sum + (c.capacity ?? 0), 0);
    if (childrenTotal > newCapacity) {
      throw new BusinessRuleException(
        this.i18n.translate('location.capacityBelowChildren', {
          args: { capacity: newCapacity, childrenTotal },
        }),
      );
    }
  }

  /** Ensure `open` is strictly earlier than `close`; throws a translated error otherwise. */
  private assertTimeOrder(open: string, close: string): void {
    if (timeToSeconds(open) >= timeToSeconds(close)) {
      throw new BusinessRuleException(
        this.i18n.translate('location.timeOrder', { args: { open, close } }),
      );
    }
  }
}
