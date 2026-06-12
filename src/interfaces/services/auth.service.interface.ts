import { LoginDto } from '../../dto/auth.dto';
import { UserRole } from '../models/user.interface';

/** Injection token for the auth service implementation. */
export const AUTH_SERVICE = 'AUTH_SERVICE';

/** Successful login payload returned to the client. */
export interface LoginResult {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    departmentId: string | null;
  };
}

export interface IAuthService {
  login(dto: LoginDto): Promise<LoginResult>;
}
