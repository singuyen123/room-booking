import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, FindOptionsWhere, TreeRepository } from 'typeorm';
import {
  ILocationRepository,
  LocationFilter,
} from '../interfaces/repositories/location.repository.interface';
import { ILocation } from '../interfaces/models/location.interface';
import { Location } from '../models/location.model';

/**
 * TypeORM-backed implementation of {@link ILocationRepository} using the
 * closure-table {@link TreeRepository}. All hierarchy persistence concerns
 * (tree reads, cascade delete) live here; business rules live in the service.
 */
@Injectable()
export class LocationRepository implements ILocationRepository {
  private readonly tree: TreeRepository<Location>;

  constructor(@InjectDataSource() dataSource: DataSource) {
    this.tree = dataSource.getTreeRepository(Location);
  }

  save(data: Partial<ILocation>): Promise<Location> {
    return this.tree.save(this.tree.create(data as Partial<Location>));
  }

  findById(id: string): Promise<Location | null> {
    // Load the owning department so callers (responses, booking rule) can use it.
    return this.tree.findOne({ where: { id }, relations: { department: true } });
  }

  findTrees(): Promise<Location[]> {
    return this.tree.findTrees();
  }

  findSubtree(root: ILocation): Promise<Location> {
    return this.tree.findDescendantsTree(root as Location);
  }

  async findDirectChildren(node: ILocation): Promise<Location[]> {
    const descendants = await this.tree.findDescendants(node as Location, { depth: 1 });
    // findDescendants includes the node itself; drop it.
    return descendants.filter((n) => n.id !== node.id);
  }

  findSelfAndAncestors(node: ILocation): Promise<Location[]> {
    // findAncestors returns the node together with all of its ancestors.
    return this.tree.findAncestors(node as Location);
  }

  countDescendants(node: ILocation): Promise<number> {
    return this.tree.countDescendants(node as Location);
  }

  findMany(filter: LocationFilter): Promise<Location[]> {
    const where: FindOptionsWhere<Location> = {};
    if (filter.type) where.type = filter.type;
    if (filter.departmentId) where.departmentId = filter.departmentId;
    if (filter.isActive !== undefined) where.isActive = filter.isActive;
    return this.tree.find({ where, order: { type: 'ASC', name: 'ASC' } });
  }

  async remove(node: ILocation): Promise<void> {
    await this.tree.remove(node as Location);
  }
}
