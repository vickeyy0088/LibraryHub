import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, finalize, map } from 'rxjs';
import { API_URL } from '../../core/api.config';
import { errorMessage, unwrap } from '../../core/auth/api-error';
import { ApiResponse } from '../../core/models/auth.models';
import { Page } from '../../core/models/library.models';

@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);

  list<T>(path: string, pageNumber = 1, pageSize = 10, search = ''): Observable<Page<T>> {
    let params = new HttpParams().set('pageNumber', pageNumber).set('pageSize', pageSize);
    if (search.trim()) params = params.set('search', search.trim());
    return this.http
      .get<ApiResponse<Page<T>>>(`${API_URL}/${path}`, { params })
      .pipe(map(unwrap));
  }

  getOne<T>(path: string): Observable<T> {
    return this.http.get<ApiResponse<T>>(`${API_URL}/${path}`).pipe(map(unwrap));
  }

  create<T>(path: string, body: unknown): Observable<T> {
    return this.http.post<ApiResponse<T>>(`${API_URL}/${path}`, body).pipe(map(unwrap));
  }

  update<T>(path: string, id: number | string, body: unknown): Observable<T> {
    return this.http.put<ApiResponse<T>>(`${API_URL}/${path}/${id}`, body).pipe(map(unwrap));
  }

  remove(path: string, id: number | string): Observable<unknown> {
    return this.http.delete<ApiResponse<unknown>>(`${API_URL}/${path}/${id}`).pipe(map(unwrap));
  }

  put(path: string): Observable<unknown> {
    return this.http.put<ApiResponse<unknown>>(`${API_URL}/${path}`, {}).pipe(map(unwrap));
  }

  putBody(path: string, body: unknown): Observable<unknown> {
    return this.http.put<ApiResponse<unknown>>(`${API_URL}/${path}`, body).pipe(map(unwrap));
  }

  post(path: string, body: unknown): Observable<unknown> {
    return this.http.post<ApiResponse<unknown>>(`${API_URL}/${path}`, body).pipe(map(unwrap));
  }

  getList<T>(path: string): Observable<T[]> {
    return this.http.get<ApiResponse<T[]>>(`${API_URL}/${path}`).pipe(map(unwrap));
  }
}

/** Paged, searchable list state shared by every admin table. */
export class Pager<T> {
  readonly items = signal<T[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly search = signal('');
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize)));

  constructor(
    private readonly api: AdminApi,
    private readonly path: string,
    readonly pageSize = 10,
  ) {}

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .list<T>(this.path, this.page(), this.pageSize, this.search())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (result) => {
          this.items.set(result.data);
          this.total.set(result.totalCount);
        },
        error: (err: unknown) => this.error.set(errorMessage(err)),
      });
  }

  find(term: string): void {
    this.search.set(term);
    this.page.set(1);
    this.load();
  }

  go(delta: number): void {
    const next = this.page() + delta;
    if (next < 1 || next > this.pageCount()) return;
    this.page.set(next);
    this.load();
  }
}
