import { ActivatedRoute } from '@angular/router';

/** The console prefix ('/admin', '/librarian' or '/member') set on the shell route. */
export function consoleBase(route: ActivatedRoute): string {
  return (route.snapshot.parent?.data['base'] as string | undefined) ?? '';
}
