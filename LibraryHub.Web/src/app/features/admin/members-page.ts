import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { errorMessage } from '../../core/auth/api-error';
import { Member } from '../../core/models/library.models';
import { RouterLink } from '@angular/router';
import { ConfirmService } from '../../shared/confirm';
import { ToastService } from '../../shared/toast';
import { AdminApi, Pager } from './admin-api';
import { PagerBar } from './pager-bar';
import { MembershipRequests } from '../membership/membership-requests';

@Component({
  selector: 'app-members-page',
  imports: [ReactiveFormsModule, PagerBar, DatePipe, RouterLink, MembershipRequests],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>Members</h1>
        <p class="muted">Approve membership requests and manage existing members.</p>
      </div>
    </header>
    @if (error(); as e) {
      <p class="alert error" role="alert">{{ e }}</p>
    }

    @if (formOpen()) {
      <form class="panel form-grid" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <h2 class="span-2">Edit member</h2>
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
          <button type="button" class="ghost" (click)="closeForm()">Cancel</button>
        </div>
      </form>
    }

    <app-membership-requests (decided)="pager.load()" />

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
  protected readonly formOpen = signal(false);
  protected readonly editingId = signal<number | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    membershipNumber: ['', [Validators.required, Validators.maxLength(30)]],
    isActive: [true],
  });

  constructor() {
    this.pager.load();
  }

  protected closeForm(): void {
    this.error.set(null);
    this.formOpen.set(false);
  }

  protected startEdit(m: Member): void {
    this.error.set(null);
    this.editingId.set(m.id);
    this.form.setValue({ membershipNumber: m.membershipNumber, isActive: m.isActive });
    this.formOpen.set(true);
  }

  protected save(): void {
    const id = this.editingId();
    if (!id) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Enter a membership number.');
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.error.set(null);
    this.api
      .update<Member>('members', id, { membershipNumber: v.membershipNumber, isActive: v.isActive })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.formOpen.set(false);
          this.toast.success('Member updated.');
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
