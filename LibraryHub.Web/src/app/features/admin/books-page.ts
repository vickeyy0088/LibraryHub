import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { errorMessage } from '../../core/auth/api-error';
import { Author, Book, Category } from '../../core/models/library.models';
import { RouterLink } from '@angular/router';
import { ConfirmService } from '../../shared/confirm';
import { ToastService } from '../../shared/toast';
import { AdminApi, Pager } from './admin-api';
import { PagerBar } from './pager-bar';

@Component({
  selector: 'app-books-page',
  imports: [ReactiveFormsModule, PagerBar, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>Books</h1>
        <p class="muted">Manage the catalogue and copy counts.</p>
      </div>
      <button type="button" class="primary" (click)="startCreate()">+ Add book</button>
    </header>
    @if (error(); as e) {
      <p class="alert error" role="alert">{{ e }}</p>
    }

    @if (formOpen()) {
      <form class="panel form-grid" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <h2 class="span-2">{{ editingId() ? 'Edit book' : 'New book' }}</h2>
        <div>
          <label for="title">Title <span class="req" aria-hidden="true">*</span></label>
          <input id="title" formControlName="title" maxlength="200" />
          @if (form.controls.title.touched && form.controls.title.invalid) {
            <small class="field-error">Title is required.</small>
          }
        </div>
        <div>
          <label for="isbn">ISBN <span class="req" aria-hidden="true">*</span></label>
          <input id="isbn" formControlName="isbn" maxlength="20" />
          @if (form.controls.isbn.touched && form.controls.isbn.invalid) {
            <small class="field-error">ISBN is required.</small>
          }
        </div>
        <div>
          <label for="authorId">Author</label>
          <select id="authorId" formControlName="authorId">
            <option [ngValue]="0" disabled>Select an author…</option>
            @for (a of authors(); track a.id) {
              <option [ngValue]="a.id">{{ a.firstName }} {{ a.lastName }}</option>
            }
          </select>
          @if (form.controls.authorId.touched && form.controls.authorId.invalid) {
            <small class="field-error">Choose an author.</small>
          }
        </div>
        <div>
          <label for="categoryId">Category</label>
          <select id="categoryId" formControlName="categoryId">
            <option [ngValue]="0" disabled>Select a category…</option>
            @for (c of categories(); track c.id) {
              <option [ngValue]="c.id">{{ c.name }}</option>
            }
          </select>
          @if (form.controls.categoryId.touched && form.controls.categoryId.invalid) {
            <small class="field-error">Choose a category.</small>
          }
        </div>
        <div>
          <label for="price">Price</label>
          <input id="price" type="number" step="0.01" min="0.01" formControlName="price" />
          @if (form.controls.price.touched && form.controls.price.invalid) {
            <small class="field-error">Price must be above 0.</small>
          }
        </div>
        <div class="two">
          <div>
            <label for="totalCopies">Total copies</label>
            <input id="totalCopies" type="number" min="0" formControlName="totalCopies" />
          </div>
          <div>
            <label for="availableCopies">Available</label>
            <input id="availableCopies" type="number" min="0" formControlName="availableCopies" />
          </div>
        </div>
        @if (form.touched && form.invalid) {
          <p class="field-error span-2">
            Fill every field: choose an author and category, price above 0, and available copies not above total.
          </p>
        }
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
        placeholder="Search books, press Enter…"
        aria-label="Search books"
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
              <th class="sortable" tabindex="0" scope="col" [attr.aria-sort]="pager.ariaSort('title')" (click)="pager.sortBy('title')" (keydown.enter)="pager.sortBy('title')">Title</th>
              <th class="sortable" tabindex="0" scope="col" [attr.aria-sort]="pager.ariaSort('isbn')" (click)="pager.sortBy('isbn')" (keydown.enter)="pager.sortBy('isbn')">ISBN</th>
              <th class="sortable" tabindex="0" scope="col" [attr.aria-sort]="pager.ariaSort('authorName')" (click)="pager.sortBy('authorName')" (keydown.enter)="pager.sortBy('authorName')">Author</th>
              <th class="sortable" tabindex="0" scope="col" [attr.aria-sort]="pager.ariaSort('categoryName')" (click)="pager.sortBy('categoryName')" (keydown.enter)="pager.sortBy('categoryName')">Category</th>
              <th class="sortable" tabindex="0" scope="col" [attr.aria-sort]="pager.ariaSort('price')" (click)="pager.sortBy('price')" (keydown.enter)="pager.sortBy('price')">Price</th>
              <th class="sortable" tabindex="0" scope="col" [attr.aria-sort]="pager.ariaSort('availableCopies')" (click)="pager.sortBy('availableCopies')" (keydown.enter)="pager.sortBy('availableCopies')">Copies</th>
              <th class="actions-col">Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (b of pager.items(); track b.id) {
              <tr>
                <td>
                  <a [routerLink]="[b.id]">{{ b.title }}</a>
                </td>
                <td class="muted">{{ b.isbn }}</td>
                <td>{{ b.authorName }}</td>
                <td>{{ b.categoryName }}</td>
                <td>{{ b.price }}</td>
                <td>
                  <span class="badge" [class.warn]="b.availableCopies === 0">
                    {{ b.availableCopies }} / {{ b.totalCopies }}
                  </span>
                </td>
                <td class="actions-col">
                  <button type="button" class="link" (click)="startEdit(b)">Edit</button>
                  @if (canDelete) {
                    <button type="button" class="link danger" (click)="remove(b)">Delete</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7" class="state-cell">@if (pager.loading()) { <span class="skeleton-row" aria-label="Loading"></span> } @else { <span class="empty-state">No books found.</span> }</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <app-pager-bar [pager]="pager" />
    </section>
  `,
})
export class BooksPage {
  private readonly api = inject(AdminApi);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(ConfirmService);
  protected readonly canDelete = inject(AuthService).hasAnyRole('Admin');
  protected readonly pager = new Pager<Book>(this.api, 'books');
  protected readonly authors = signal<Author[]>([]);
  protected readonly categories = signal<Category[]>([]);
  protected readonly formOpen = signal(false);
  protected readonly editingId = signal<number | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  private suggestedIsbn: string | null = null;

  protected readonly form = inject(NonNullableFormBuilder).group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    isbn: ['', [Validators.required, Validators.maxLength(20)]],
    price: [0, [Validators.required, Validators.min(0.01)]],
    totalCopies: [1, [Validators.required, Validators.min(0)]],
    availableCopies: [1, [Validators.required, Validators.min(0)]],
    authorId: [0, [Validators.min(1)]],
    categoryId: [0, [Validators.min(1)]],
  });

  constructor() {
    this.pager.load();
    this.api.list<Author>('authors', 1, 100).subscribe({ next: (r) => this.authors.set(r.data) });
    this.api.list<Category>('categories', 1, 100).subscribe({ next: (r) => this.categories.set(r.data) });
  }

  protected startCreate(): void {
    this.editingId.set(null);
    this.form.reset({ title: '', isbn: '', price: 0, totalCopies: 1, availableCopies: 1, authorId: 0, categoryId: 0 });
    this.formOpen.set(true);
    this.suggestIsbn();
  }

  protected startEdit(b: Book): void {
    this.editingId.set(b.id);
    this.form.setValue({
      title: b.title,
      isbn: b.isbn,
      price: b.price,
      totalCopies: b.totalCopies,
      availableCopies: b.availableCopies,
      authorId: b.authorId,
      categoryId: b.categoryId,
    });
    this.formOpen.set(true);
  }

  // Fills the new-book ISBN, but never replaces one the user typed or one belonging to a book being edited
  private suggestIsbn(): void {
    this.api.getOne<string>('books/next-isbn').subscribe({
      next: (isbn) => {
        const control = this.form.controls.isbn;
        const untouched = control.value === '' || control.value === this.suggestedIsbn;
        if (this.editingId() !== null || !untouched) return;
        this.suggestedIsbn = isbn;
        control.setValue(isbn);
      },
      // The field stays empty and can be typed by hand
      error: () => undefined,
    });
  }

  protected save(): void {
    const v = this.form.getRawValue();
    if (this.form.invalid || v.availableCopies > v.totalCopies) {
      this.form.markAllAsTouched();
      this.error.set(v.availableCopies > v.totalCopies ? 'Available copies cannot exceed total copies.' : null);
      return;
    }
    const id = this.editingId();
    this.saving.set(true);
    this.error.set(null);
    const request = id ? this.api.update<Book>('books', id, v) : this.api.create<Book>('books', v);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.formOpen.set(false);
        this.toast.success(id ? 'Book updated.' : 'Book created.');
        this.pager.load();
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.error.set(errorMessage(e));
        // Someone else may have taken the suggested number
        if (!id) this.suggestIsbn();
      },
    });
  }

  protected remove(b: Book): void {
    this.dialog.ask(`Delete "${b.title}"?`, () => {
      this.error.set(null);
      this.api.remove('books', b.id).subscribe({
        next: () => {
          this.toast.success('Book deleted.');
          this.pager.load();
        },
        error: (e: unknown) => this.error.set(errorMessage(e)),
      });
    });
  }
}
