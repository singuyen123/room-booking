/**
 * Domain contract for a department (an organisational unit that can own rooms).
 * Implemented by the TypeORM entity in `models/department.model.ts`.
 */
export interface IDepartment {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
