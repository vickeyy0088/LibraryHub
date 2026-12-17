import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { API_URL } from '../api.config';
import { ApiResponse } from '../models/auth.models';
import { Member, MembershipRequest, Page } from '../models/library.models';
import { ApiError, unwrap } from './api-error';

/** Whether the signed-in Member-role user has been given a library membership yet, and their latest request. */
@Injectable({ providedIn: 'root' })
export class MembershipService {
  private readonly http = inject(HttpClient);

  /** null while unknown, true once staff have added the user as a member. */
  readonly hasMembership = signal<boolean | null>(null);

  /** The user's most recent membership request (pending first), if any. */
  readonly request = signal<MembershipRequest | null>(null);

  reset(): void {
    this.hasMembership.set(null);
    this.request.set(null);
  }

  refresh(): void {
    this.http
      .get<ApiResponse<Member>>(`${API_URL}/members/me`)
      .pipe(map(unwrap))
      .subscribe({
        next: () => {
          this.hasMembership.set(true);
          this.request.set(null);
        },
        error: (e: unknown) => {
          if (!(e instanceof ApiError)) return;
          this.hasMembership.set(false);
          this.loadRequest();
        },
      });
  }

  requestMembership(): Observable<MembershipRequest> {
    return this.http.post<ApiResponse<MembershipRequest>>(`${API_URL}/membershiprequests`, {}).pipe(
      map(unwrap),
      tap((r) => this.request.set(r)),
    );
  }

  private loadRequest(): void {
    const params = new HttpParams().set('pageNumber', 1).set('pageSize', 1);
    this.http
      .get<ApiResponse<Page<MembershipRequest>>>(`${API_URL}/membershiprequests`, { params })
      .pipe(map(unwrap))
      .subscribe({
        next: (page) => this.request.set(page.data[0] ?? null),
        error: () => undefined,
      });
  }
}

/** TMember = registered, not yet a member. PMember = staff have added the membership. */
export function roleLabel(role: string, hasMembership: boolean | null): string {
  if (role !== 'Member' || hasMembership === null) return role;
  return hasMembership ? 'PMember' : 'TMember';
}
