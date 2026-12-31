import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { routes } from '../../app.routes';
import { MemberAccount } from './member-account';

function signIn(role: string) {
  const user = { id: '1', fullName: 'Ada Lovelace', email: 'ada@x.com', roles: [role] };
  sessionStorage.setItem(
    'libraryhub.session',
    JSON.stringify({
      user,
      tokens: {
        accessToken: 'a1',
        refreshToken: 'r1',
        accessTokenExpiresAt: '2099-01-01T00:00:00Z',
        refreshTokenExpiresAt: '2099-01-02T00:00:00Z',
      },
    }),
  );
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  const fixture = TestBed.createComponent(MemberAccount);
  fixture.detectChanges();
  const element: HTMLElement = fixture.nativeElement;
  return { fixture, element, user, http: TestBed.inject(HttpTestingController) };
}

describe('Account page', () => {
  beforeEach(() => sessionStorage.clear());

  it.each(['librarian', 'admin'])('has a route in the %s console', (path) => {
    const area = routes.find((r) => r.path === path);

    expect(area?.children?.map((c) => c.path)).toContain('account');
  });

  it.each(['Librarian', 'Admin'])('lets the %s role change their name', (role) => {
    const { fixture, element, user, http } = signIn(role);
    const name = element.querySelector<HTMLInputElement>('#fullName')!;
    expect(name.value).toBe('Ada Lovelace');

    name.value = 'Ada King';
    name.dispatchEvent(new Event('input'));
    element.querySelector<HTMLFormElement>('#name-form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const update = http.expectOne('/api/auth/me');
    expect(update.request.method).toBe('PUT');
    expect(update.request.body).toEqual({ fullName: 'Ada King' });
    update.flush({ success: true, message: 'ok', data: user });
    http
      .expectOne('/api/auth/me')
      .flush({ success: true, message: 'ok', data: { ...user, fullName: 'Ada King' } });
    fixture.detectChanges();

    expect(element.querySelector('.who strong')?.textContent).toContain('Ada King');
  });

  it('keeps the name form off the member account page', () => {
    const { element } = signIn('Member');

    expect(element.querySelector('#name-form')).toBeNull();
  });
});
