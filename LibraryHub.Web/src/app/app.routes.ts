import { Routes } from '@angular/router';
import { dashboardRedirectGuard, guestGuard, roleGuard } from './core/auth/auth.guards';

/** Pages shared by the admin and librarian consoles; only the overview and extras differ. */
const sharedStaffPages: Routes = [
  {
    path: 'books',
    title: 'Books · LibraryHub',
    loadComponent: () => import('./features/admin/books-page').then((m) => m.BooksPage),
  },
  {
    path: 'books/:id',
    title: 'Book · LibraryHub',
    loadComponent: () => import('./features/detail/book-detail').then((m) => m.BookDetail),
  },
  {
    path: 'authors',
    title: 'Authors · LibraryHub',
    loadComponent: () => import('./features/admin/authors-page').then((m) => m.AuthorsPage),
  },
  {
    path: 'authors/:id',
    title: 'Author · LibraryHub',
    loadComponent: () => import('./features/detail/author-detail').then((m) => m.AuthorDetail),
  },
  {
    path: 'categories',
    title: 'Categories · LibraryHub',
    loadComponent: () => import('./features/admin/categories-page').then((m) => m.CategoriesPage),
  },
  {
    path: 'members',
    title: 'Members · LibraryHub',
    loadComponent: () => import('./features/admin/members-page').then((m) => m.MembersPage),
  },
  {
    path: 'members/:id',
    title: 'Member · LibraryHub',
    loadComponent: () => import('./features/detail/member-detail').then((m) => m.MemberDetail),
  },
  {
    path: 'loans',
    title: 'Loans · LibraryHub',
    loadComponent: () => import('./features/admin/loans-page').then((m) => m.LoansPage),
  },
  {
    path: 'health',
    title: 'System health · LibraryHub',
    loadComponent: () => import('./features/admin/health-page').then((m) => m.HealthPage),
  },
  {
    path: 'reports',
    title: 'Reports · LibraryHub',
    loadComponent: () => import('./features/admin/reports-page').then((m) => m.ReportsPage),
  },
  {
    path: 'account',
    title: 'My account · LibraryHub',
    loadComponent: () =>
      import('./features/member/member-account').then((m) => m.MemberAccount),
  },
];

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'LibraryHub · Find your perfect study space',
    loadComponent: () => import('./features/home/home').then((m) => m.Home),
  },
  {
    path: 'login',
    canActivate: [guestGuard],
    title: 'Sign in · LibraryHub',
    loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    title: 'Create account · LibraryHub',
    loadComponent: () => import('./features/auth/register/register').then((m) => m.Register),
  },
  { path: 'dashboard', canActivate: [dashboardRedirectGuard], children: [] },
  {
    path: 'member',
    canActivate: [roleGuard('Member')],
    data: { base: '/member' },
    loadComponent: () => import('./features/admin/admin-shell').then((m) => m.AdminShell),
    children: [
      {
        path: '',
        title: 'Member dashboard · LibraryHub',
        loadComponent: () =>
          import('./features/dashboard/member-dashboard').then((m) => m.MemberDashboard),
      },
      {
        path: 'books',
        title: 'Browse books · LibraryHub',
        loadComponent: () => import('./features/member/member-books').then((m) => m.MemberBooks),
      },
      {
        path: 'books/:id',
        title: 'Book · LibraryHub',
        loadComponent: () => import('./features/detail/book-detail').then((m) => m.BookDetail),
      },
      {
        path: 'profile',
        title: 'My profile · LibraryHub',
        loadComponent: () =>
          import('./features/member/member-profile').then((m) => m.MemberProfile),
      },
      {
        path: 'loans',
        title: 'My loans · LibraryHub',
        loadComponent: () => import('./features/member/member-loans').then((m) => m.MemberLoans),
      },
      {
        path: 'account',
        title: 'My account · LibraryHub',
        loadComponent: () =>
          import('./features/member/member-account').then((m) => m.MemberAccount),
      },
    ],
  },
  {
    path: 'librarian',
    canActivate: [roleGuard('Librarian')],
    data: { base: '/librarian' },
    loadComponent: () => import('./features/admin/admin-shell').then((m) => m.AdminShell),
    children: [
      {
        path: '',
        title: 'Librarian dashboard · LibraryHub',
        loadComponent: () =>
          import('./features/dashboard/librarian-dashboard').then((m) => m.LibrarianDashboard),
      },
      {
        path: 'requests',
        title: 'Borrow requests · LibraryHub',
        loadComponent: () =>
          import('./features/borrow/borrow-requests').then((m) => m.BorrowRequestsPage),
      },
      ...sharedStaffPages,
    ],
  },
  {
    path: 'admin',
    canActivate: [roleGuard('Admin')],
    data: { base: '/admin' },
    loadComponent: () => import('./features/admin/admin-shell').then((m) => m.AdminShell),
    children: [
      {
        path: '',
        title: 'Admin dashboard · LibraryHub',
        loadComponent: () =>
          import('./features/dashboard/admin-dashboard').then((m) => m.AdminDashboard),
      },
      ...sharedStaffPages,
      {
        path: 'users',
        title: 'Users & roles · LibraryHub',
        loadComponent: () => import('./features/admin/users-page').then((m) => m.UsersPage),
      },
    ],
  },
  {
    path: 'forbidden',
    title: 'Access denied · LibraryHub',
    loadComponent: () => import('./features/forbidden/forbidden').then((m) => m.Forbidden),
  },
  { path: '**', redirectTo: '' },
];
