import { ILocation, LocationType } from '../models/location.interface';

/** Injection token for the location repository implementation. */
export const LOCATION_REPOSITORY = 'LOCATION_REPOSITORY';

/** Optional filters for a flat location listing. */
export interface LocationFilter {
  type?: LocationType;
  departmentId?: string;
  isActive?: boolean;
}

/**
 * Persistence contract for the location hierarchy. Services depend on this
 * abstraction; the TypeORM-backed implementation lives in
 * `repositories/location.repository.ts`.
 */
export interface ILocationRepository {
  /** Persist a new or existing node and return the saved entity. */
  save(data: Partial<ILocation>): Promise<ILocation>;

  /** Find a single node by id, or `null` if it does not exist. */
  findById(id: string): Promise<ILocation | null>;

  /** Return the full forest of trees (each root with nested children). */
  findTrees(): Promise<ILocation[]>;

  /** Return the subtree rooted at `root`, with nested children. */
  findSubtree(root: ILocation): Promise<ILocation>;

  /** Return only the direct children of a node. */
  findDirectChildren(node: ILocation): Promise<ILocation[]>;

  /** Return the node together with all of its ancestors (self included). */
  findSelfAndAncestors(node: ILocation): Promise<ILocation[]>;

  /** Count all descendants of a node (including the node itself). */
  countDescendants(node: ILocation): Promise<number>;

  /** Flat, filtered listing of nodes. */
  findMany(filter: LocationFilter): Promise<ILocation[]>;

  /** Remove a node and (via cascade) its subtree. */
  remove(node: ILocation): Promise<void>;
}
