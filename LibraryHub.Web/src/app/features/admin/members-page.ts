import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { errorMessage } from '../../core/auth/api-error';
import { ManagedUser, Member } from '../../core/models/library.models';
import { RouterLink } from '@angular/router';
import { ConfirmService } from '../../shared/confirm';
import { ToastService } from '../../shared/toast';
import { AdminApi, Pager } from './admin-api';
import { PagerBar } from './pager-bar';

@Component({
  selector: 'app-members-page',
  imports: [ReactiveFormsModule, PagerBar, DatePipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>Members</h1>
        <p class="muted">Give registered users a library membership.</p>
      </div>
      <button type="button" class="primary" (click)="startCreate()">+ Add member</button>
    </header>
    @if (error(); as e) {
      <p class="alert error" role="alert">{{ e }}</p>
    }

    @if (formOpen()) {
      <form class="panel form-grid" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <h2 class="span-2">{{ editingId() ? 'Edit member' : 'New member' }}</h2>
        @if (!editingId()) {
          <div class="span-2">
            <label for="applicationUserId">User account</label>
            @if (users().length > 0) {
              <select id="applicationUserId" formControlName="applicationUserId">
                <option value="" disabled>Select a user…</option>
                @for (u of users(); track u.id) {
                  <option [value]="u.id">{{ u.fullName }} ({{ u.email }})</option>
                }
              </select>
            } @else {
              <input id="applicationUserId" formControlName="applicationUserId" placeholder="Paste the user account ID" />
            }
          </div>
        }
        <div>
          <label for="membershipNumber">Membership number</label>
          <input id="membershipNumber" formControlName="membershipNumber" maxlength="30" />
        </div>
        <div class="check">
          <label><input type="checkbox" formControlName="isActive" /> Active</label>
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
        placeholder="Search members, press Enter…"
        aria-label="Search members"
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
              <th class="sortable" tabindex="0" scope="col" [attr.aria-sort]="pager.ariaSort('id')" (click)="pager.sortBy('id')" (keydown.enter)="pager.sortBy('id')">#</th>
              <th class="sortable" tabindex="0" scope="col" [attr.aria-sort]="pager.ariaSort('fullName')" (click)="pager.sortBy('fullName')" (keydown.enter)="pager.sortBy('fullName')">Name</th>
              <th class="sortable" tabindex="0" scope="col" [attr.aria-sort]="pager.ariaSort('email')" (click)="pager.sortBy('email')" (keydown.enter)="pager.sortBy('email')">Email</th>
              <th class="sortable" tabindex="0" scope="col" [attr.aria-sort]="pager.ariaSort('membershipDate')" (click)="pager.sortBy('membershipDate')" (keydown.enter)="pager.sortBy('membershipDate')">Joined</th>
              <th>Status</th>
              <th class="actions-col">Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (m of pager.items(); track m.id) {
              <tr>
                <td>
                  <a [routerLink]="[m.id]">{{ m.membershipNumber }}</a>
                </td>
                <td>{{ m.fullName || '—' }}</td>
                <td class="muted">{{ m.email || '—' }}</td>
                <td class="muted">{{ m.membershipDate | date: 'mediumDate' }}</td>
                <td>
                  <span class="badge" [class.ok]="m.isActive" [class.danger]="!m.isActive">{{ m.isActive ? 'Active' : 'Inactive' }}</span>
                </td>
                <td class="actions-col">
                  <button type="button" class="link" (click)="startEdit(m)">Edit</button>
                  @if (canDelete) {
                    <button type="button" class="link danger" (click)="remove(m)">Delete</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="6" class="state-cell">@if (pager.loading()) { <span class="skeleton-row" aria-label="Loading"></span> } @else { <span class="empty-state">No members found.</span> }</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <app-pager-bar [pager]="pager" />
    </section>
  `,
})
export class MembersPage {
  private readonly api = inject(AdminApi);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(ConfirmService);
  protected readonly canDelete = inject(AuthService).hasAnyRole('Admin');
  protected readonly pager = new Pager<Member>(this.api, 'members');
  protected readonly users = signal<ManagedUser[]>([]);
  protected readonly formOpen = signal(false);
  protected readonly editingId = signal<number | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    applicationUserId: [''],
    membershipNumber: ['', [Validators.required, Validators.maxLength(30)]],
    isActive: [true],
  });

  constructor() {
    this.pager.load();
    this.api.list<ManagedUser>('users', 1, 100).subscribe({ next: (r) => this.users.set(r.data) });
  }

  protected startCreate(): void {
    this.editingId.set(null);
    this.form.reset({ applicationUserId: '', membershipNumber: '', isActive: true });
    this.form.controls.applicationUserId.addValidators(Validators.required);
    this.form.controls.applicationUserId.updateValueAndValidity();
    this.formOpen.set(true);
  }

  protected startEdit(m: Member): void {
    this.editingId.set(m.id);
    this.form.controls.applicationUserId.clearValidators();
    this.form.controls.applicationUserId.updateValueAndValidity();
    this.form.setValue({
      applicationUserId: m.applicationUserId,
      membershipNumber: m.membershipNumber,
      isActive: m.isActive,
    });
    this.formOpen.set(true);
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Select a user and enter a membership number.');
      return;
    }
    const v = this.form.getRawValue();
    const id = this.editingId();
    this.saving.set(true);
    this.error.set(null);
    const request = id
      ? this.api.update<Member>('members', id, { membershipNumber: v.membershipNumber, isActive: v.isActive })
      : this.api.create<Member>('members', v);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.formOpen.set(false);
        this.toast.success(id ? 'Member updated.' : 'Member created.');
        this.pager.load();
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.error.set(errorMessage(e));
      },
    });
  }

  protected remove(m: Member): void {
    this.dialog.ask(`Delete member ${m.membershipNumber}?`, () => {
      this.error.set(null);
      this.api.remove('members', m.id).subscribe({
        next: () => {
          this.toast.success('Member deleted.');
          this.pager.load();
        },
        error: (e: unknown) => this.error.set(errorMessage(e)),
      });
    });
  }
}
