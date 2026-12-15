import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { errorMessage } from '../../core/auth/api-error';
import { Author } from '../../core/models/library.models';
import { RouterLink } from '@angular/router';
import { ConfirmService } from '../../shared/confirm';
import { ToastService } from '../../shared/toast';
import { AdminApi, Pager } from './admin-api';
import { PagerBar } from './pager-bar';

@Component({
  selector: 'app-authors-page',
  imports: [ReactiveFormsModule, PagerBar, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>Authors</h1>
        <p class="muted">Add, edit and remove authors.</p>
      </div>
      <button type="button" class="primary" (click)="startCreate()">+ Add author</button>
    </header>
    @if (error(); as e) {
      <p class="alert error" role="alert">{{ e }}</p>
    }

    @if (formOpen()) {
      <form class="panel form-grid" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <h2 class="span-2">{{ editingId() ? 'Edit author' : 'New author' }}</h2>
        <div>
          <label for="firstName">First name <span class="req" aria-hidden="true">*</span></label>
          <input id="firstName" formControlName="firstName" maxlength="100" />
          @if (form.controls.firstName.touched && form.controls.firstName.invalid) {
            <small class="field-error">First name is required.</small>
          }
        </div>
        <div>
          <label for="lastName">Last name <span class="req" aria-hidden="true">*</span></label>
          <input id="lastName" formControlName="lastName" maxlength="100" />
          @if (form.controls.lastName.touched && form.controls.lastName.invalid) {
            <small class="field-error">Last name is required.</small>
          }
        </div>
        <div class="span-2">
          <label for="biography">Biography</label>
          <textarea id="biography" formControlName="biography" rows="3" maxlength="1000"></textarea>
        </div>
        <div class="form-actions span-2">
          <button type="submit" class="primary" [disabled]="saving()">
            {{ saving() ? 'Saving…' : 'Save' }}
          </button>
          <button type="button" class="ghost" (click)="formOpen.set(false)">Cancel</button>
        </div>
      </form>
    }

    <section class="panel">
      <input
        class="search"
        type="search"
        placeholder="Search authors, press Enter…"
        aria-label="Search authors"
        (keyup.enter)="pager.find(q.value)"
        #q
      />
      @if (pager.error(); as e) {
        <p class="alert error">{{ e }}</p>
      }
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th class="sortable" tabindex="0" scope="col" [attr.aria-sort]="pager.ariaSort('firstName')" (click)="pager.sortBy('firstName')" (keydown.enter)="pager.sortBy('firstName')">Name</th>
              <th>Biography</th>
              <th class="actions-col">Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (a of pager.items(); track a.id) {
              <tr>
                <td>
                  <a [routerLink]="[a.id]">{{ a.firstName }} {{ a.lastName }}</a>
                </td>
                <td class="muted clip">{{ a.biography || '—' }}</td>
                <td class="actions-col">
                  <button type="button" class="link" (click)="startEdit(a)">Edit</button>
                  @if (canDelete) {
                    <button type="button" class="link danger" (click)="remove(a)">Delete</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="3" class="state-cell">@if (pager.loading()) { <span class="skeleton-row" aria-label="Loading"></span> } @else { <span class="empty-state">No authors found.</span> }</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <app-pager-bar [pager]="pager" />
    </section>
  `,
})
export class AuthorsPage {
  private readonly api = inject(AdminApi);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(ConfirmService);
  protected readonly canDelete = inject(AuthService).hasAnyRole('Admin');
  protected readonly pager = new Pager<Author>(this.api, 'authors');
  protected readonly formOpen = signal(false);
  protected readonly editingId = signal<number | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    firstName: ['', [Validators.required, Validators.maxLength(100)]],
    lastName: ['', [Validators.required, Validators.maxLength(100)]],
    biography: [''],
  });

  constructor() {
    this.pager.load();
  }

  protected startCreate(): void {
    this.editingId.set(null);
    this.form.reset();
    this.formOpen.set(true);
  }

  protected startEdit(a: Author): void {
    this.editingId.set(a.id);
    this.form.setValue({ firstName: a.firstName, lastName: a.lastName, biography: a.biography ?? '' });
    this.formOpen.set(true);
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const body = { ...v, biography: v.biography || null };
    const id = this.editingId();
    this.saving.set(true);
    this.error.set(null);
    const request = id
      ? this.api.update<Author>('authors', id, body)
      : this.api.create<Author>('authors', body);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.formOpen.set(false);
        this.toast.success(id ? 'Author updated.' : 'Author created.');
        this.pager.load();
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.error.set(errorMessage(e));
      },
    });
  }

  protected remove(a: Author): void {
    this.dialog.ask(`Delete ${a.firstName} ${a.lastName}?`, () => {
      this.error.set(null);
      this.api.remove('authors', a.id).subscribe({
        next: () => {
          this.toast.success('Author deleted.');
          this.pager.load();
        },
        error: (e: unknown) => this.error.set(errorMessage(e)),
      });
    });
  }
}
