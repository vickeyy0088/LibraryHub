export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

export type Role = 'Admin' | 'Librarian' | 'Member';

// Define an interface (a contract for object shape)
export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  roles: string[];
}

export interface Tokens {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt: string;
  refreshTokenExpiresAt: string;
}

export interface Session {
  user: AuthUser;
  tokens: Tokens;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  password: string;
  role: 'Member';
}
