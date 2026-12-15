import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth.service';

const session = {
  user: { id: '1', fullName: 'Ada', email: 'ada@x.com', roles: ['Member'] },
  tokens: {
    accessToken: 'a1',
    refreshToken: 'r1',
    accessTokenExpiresAt: '2099-01-01T00:00:00Z',
    refreshTokenExpiresAt: '2099-01-02T00:00:00Z',
  },
};

describe('AuthService', () => {
  let auth: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('stores the session on successful login', () => {
    auth.login({ email: 'ada@x.com', password: 'pw' }).subscribe();
    http.expectOne('/api/auth/login').flush({ success: true, message: 'ok', data: session });

    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.accessToken()).toBe('a1');
    expect(auth.hasAnyRole('Admin', 'Member')).toBe(true);
    expect(auth.hasAnyRole('Admin')).toBe(false);
  });

  it('surfaces the API message when login returns success=false', () => {
    let message = '';
    auth.login({ email: 'ada@x.com', password: 'bad' }).subscribe({
      error: (e: Error) => (message = e.message),
    });
    http
      .expectOne('/api/auth/login')
      .flush({ success: false, message: 'Invalid credentials', data: null });

    expect(message).toBe('Invalid credentials');
    expect(auth.isAuthenticated()).toBe(false);
  });

  it('shares one refresh request between concurrent callers', () => {
    auth.login({ email: 'ada@x.com', password: 'pw' }).subscribe();
    http.expectOne('/api/auth/login').flush({ success: true, message: 'ok', data: session });

    auth.refresh().subscribe();
    auth.refresh().subscribe();
    const req = http.expectOne('/api/auth/refresh');
    req.flush({
      success: true,
      message: 'ok',
      data: { tokens: { ...session.tokens, accessToken: 'a2', refreshToken: 'r2' } },
    });

    expect(auth.accessToken()).toBe('a2');
  });
});
