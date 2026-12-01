export function dashboardUrlFor(roles: readonly string[]): string {
  if (roles.includes('Admin')) return '/admin';
  if (roles.includes('Librarian')) return '/librarian';
  return '/member';
}
