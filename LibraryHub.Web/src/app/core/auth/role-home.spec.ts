import { dashboardUrlFor } from './role-home';

describe('dashboardUrlFor', () => {
  it('sends admins to the admin dashboard', () => {
    expect(dashboardUrlFor(['Member', 'Admin'])).toBe('/admin');
  });

  it('sends librarians to the librarian dashboard', () => {
    expect(dashboardUrlFor(['Librarian'])).toBe('/librarian');
  });

  it('sends members to the member dashboard', () => {
    expect(dashboardUrlFor(['Member'])).toBe('/member');
  });

  it('falls back to the member dashboard when no role matches', () => {
    expect(dashboardUrlFor([])).toBe('/member');
  });
});
