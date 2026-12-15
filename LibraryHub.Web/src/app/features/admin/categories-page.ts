import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { errorMessage } from '../../core/auth/api-error';
import { Category } from '../../core/models/library.models';
import { ConfirmService } from '../../shared/confirm';
import { ToastService } from '../../shared/toast';
import { AdminApi, Pager } from './admin-api';
import { PagerBar } from './pager-bar';

@Component({
  selector: 'app-categories-page',
  imports: [ReactiveFormsModule, PagerBar, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>Categories</h1>
        <p class="muted">Organise books into categories.</p>
      </div>
      <button type="button" class="primary" (click)="startCreate()">+ Add category</button>
    </header>
    @if (error(); as e) {
      <p class="alert error" role="alert">{{ e }}</p>
    }

    @if (formOpen()) {
      <form class="panel form-grid" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <h2 class="span-2">{{ editingId() ? 'Edit category' : 'New category' }}</h2>
        <div class="span-2">
          <label for="name">Name <span class="req" aria-hidden="true">*</span></label>
          <input id="name" formControlName="name" maxlength="100" />
          @if (form.controls.name.touched && form.controls.name.invalid) {
            <small class="field-error">Name is required.</small>
          }
        </div>
        <div class="span-2">
          <label for="description">Description</label>
          <textarea id="description" formControlName="description" rows="3" maxlength="500"></textarea>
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
        placeholder="Search categories, press Enter…"
        aria-label="Search categories"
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
              <th class="sortable" tabindex="0" scope="col" [attr.aria-sort]="pager.ariaSort('name')" (click)="pager.sortBy('name')" (keydown.enter)="pager.sortBy('name')">Name</th>
              <th>Description</th>
              <th class="sortable" tabindex="0" scope="col" [attr.aria-sort]="pager.ariaSort('createdAt')" (click)="pager.sortBy('createdAt')" (keydown.enter)="pager.sortBy('createdAt')">Created</th>
              <th class="actions-col">Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (c of pager.items(); track c.id) {
              <tr>
                <td>{{ c.name }}</td>
                <td class="muted clip">{{ c.description || '—' }}</td>
                <td class="muted">{{ c.createdAt | date: 'mediumDate' }}</td>
                <td class="actions-col">
                  <button type="button" class="link" (click)="startEdit(c)">Edit</button>
                  @if (canDelete) {
                    <button type="button" class="link danger" (click)="remove(c)">Delete</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="4" class="state-cell">@if (pager.loading()) { <span class="skeleton-row" aria-label="Loading"></span> } @else { <span class="empty-state">No categories found.</span> }</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <app-pager-bar [pager]="pager" />
    </section>
  `,
})
export class CategoriesPage {
  private readonly api = inject(AdminApi);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(ConfirmService);
  protected readonly canDelete = inject(AuthService).hasAnyRole('Admin');
  protected readonly pager = new Pager<Category>(this.api, 'categories');
  protected readonly formOpen = signal(false);
  protected readonly editingId = signal<number | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    description: [''],
  });

  constructor() {
    this.pager.load();
  }

  protected startCreate(): void {
    this.editingId.set(null);
    this.form.reset();
    this.formOpen.set(true);
  }

  protected startEdit(c: Category): void {
    this.editingId.set(c.id);
    this.form.setValue({ name: c.name, description: c.description ?? '' });
    this.formOpen.set(true);
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const body = { name: v.name, description: v.description || null };
    const id = this.editingId();
    this.saving.set(true);
    this.error.set(null);
    const request = id
      ? this.api.update<Category>('categories', id, body)
      : this.api.create<Category>('categories', body);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.formOpen.set(false);
        this.toast.success(id ? 'Category updated.' : 'Category created.');
        this.pager.load();
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.error.set(errorMessage(e));
      },
    });
  }

  protected remove(c: Category): void {
    this.dialog.ask(`Delete category "${c.name}"?`, () => {
      this.error.set(null);
      this.api.remove('categories', c.id).subscribe({
        next: () => {
          this.toast.success('Category deleted.');
          this.pager.load();
        },
        error: (e: unknown) => this.error.set(errorMessage(e)),
      });
    });
  }
}
