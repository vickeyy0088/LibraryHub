import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, map, of, shareReplay, tap, throwError } from 'rxjs';
import { API_URL } from '../api.config';
import {
  ApiResponse,
  AuthUser,
  LoginRequest,
  RegisterRequest,
  Session,
  Tokens,
} from '../models/auth.models';
import { unwrap } from './api-error';

const STORAGE_KEY = 'libraryhub.session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly session = signal<Session | null>(readSession());
  private refreshInFlight?: Observable<Tokens>;

  readonly user = computed(() => this.session()?.user ?? null);
  readonly isAuthenticated = computed(() => this.session() !== null);

  accessToken(): string | null {
    return this.session()?.tokens.accessToken ?? null;
  }

  hasAnyRole(...roles: string[]): boolean {
    const own = this.user()?.roles ?? [];
    return roles.some((role) => own.includes(role));
  }

  login(request: LoginRequest): Observable<AuthUser> {
    return this.http.post<ApiResponse<Session>>(`${API_URL}/auth/login`, request).pipe(
      map(unwrap),
      tap((session) => this.setSession(session)),
      map((session) => session.user),
    );
  }

  register(request: RegisterRequest): Observable<void> {
    return this.http
      .post<ApiResponse<unknown>>(`${API_URL}/auth/register`, request)
      .pipe(map(unwrap), map(() => undefined));
  }

  loadCurrentUser(): Observable<AuthUser> {
    return this.http.get<ApiResponse<AuthUser>>(`${API_URL}/auth/me`).pipe(
      map(unwrap),
      tap((user) => {
        const current = this.session();
        if (current) this.setSession({ ...current, user });
      }),
    );
  }

  refresh(): Observable<Tokens> {
    const current = this.session();
    if (!current) return throwError(() => new Error('No active session.'));

    this.refreshInFlight ??= this.http
      .post<ApiResponse<{ tokens: Tokens }>>(`${API_URL}/auth/refresh`, {
        refreshToken: current.tokens.refreshToken,
      })
      .pipe(
        map(unwrap),
        map((data) => data.tokens),
        tap((tokens) => this.setSession({ ...current, tokens })),
        finalize(() => (this.refreshInFlight = undefined)),
        shareReplay(1),
      );

    return this.refreshInFlight;
  }

  logout(): void {
    const refreshToken = this.session()?.tokens.refreshToken;
    this.clearSession();
    if (refreshToken) {
      this.http
        .post(`${API_URL}/auth/logout`, { refreshToken })
        .pipe(catchError(() => of(null)))
        .subscribe();
    }
    void this.router.navigate(['/']);
  }

  clearSession(): void {
    this.session.set(null);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // storage unavailable
    }
  }

  private setSession(session: Session): void {
    this.session.set(session);
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // storage unavailable
    }
  }
}

function readSession(): Session | null {
  try {
    localStorage.removeItem(STORAGE_KEY); // sessions from older builds survived tab close
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}
