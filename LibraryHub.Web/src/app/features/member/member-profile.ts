import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiError, errorMessage } from '../../core/auth/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { MembershipService } from '../../core/auth/membership.service';
import { Loan, Member } from '../../core/models/library.models';
import { ToastService } from '../../shared/toast';
import { AdminApi } from '../admin/admin-api';

@Component({
  selector: 'app-member-profile',
  imports: [ReactiveFormsModule, RouterLink, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>My profile</h1>
        <p class="muted">Your membership and personal details.</p>
      </div>
    </header>

    @if (loadError(); as e) {
      <p class="alert error" role="alert">{{ e }}</p>
    }

    <div class="split">
    <section class="panel">
      <h2>Membership</h2>
      @if (member(); as m) {
        <dl class="info-grid">
          <div class="info-tile">
            <dt>Membership no.</dt>
            <dd class="mono">{{ m.membershipNumber }}</dd>
          </div>
          <div class="info-tile">
            <dt>Status</dt>
            <dd>
              <span class="badge" [class.ok]="m.isActive" [class.warn]="!m.isActive">{{ m.isActive ? 'Active' : 'Inactive' }}</span>
            </dd>
          </div>
          <div class="info-tile">
            <dt>Member since</dt>
            <dd>{{ m.membershipDate | date: 'mediumDate' }}</dd>
          </div>
          <div class="info-tile">
            <dt>Books on loan</dt>
            <dd>
              {{ openLoans() }}
              <a routerLink="../loans">View my loans</a>
            </dd>
          </div>
        </dl>
      } @else if (membership.hasMembership() === false) {
        <div class="stack">
          <p>You are not a library member yet (TMember). A librarian has to approve your membership before you can borrow books.</p>
          @if (membership.request(); as r) {
            @if (r.status === 'Pending') {
              <p><span class="badge warn">Request pending</span> Sent {{ r.requestedAt | date: 'medium' }}. A librarian will review it soon.</p>
            } @else if (r.status === 'Rejected') {
              <p><span class="badge danger">Request rejected</span>@if (r.rejectionReason) { {{ r.rejectionReason }} }</p>
            }
          }
          @if (membership.request()?.status !== 'Pending') {
            <button type="button" class="primary" [disabled]="requesting()" (click)="requestMembership()">
              {{ requesting() ? 'Sending…' : (membership.request() ? 'Request again' : 'Request membership') }}
            </button>
          }
        </div>
      } @else if (!loadError()) {
        <div class="skeleton-row" role="status" aria-label="Loading"></div>
      }
    </section>

    <form class="panel form-grid stack" [formGroup]="form" (ngSubmit)="save()" novalidate>
      <h2 class="span-2">Personal details</h2>
      @if (error(); as e) {
        <p class="alert error span-2" role="alert">{{ e }}</p>
      }
      <div>
        <label for="fullName">Full name</label>
        <input id="fullName" formControlName="fullName" maxlength="100" autocomplete="name" />
        @if (form.controls.fullName.touched && form.controls.fullName.invalid) {
          <small class="field-error">Enter 2 to 100 characters.</small>
        }
      </div>
      <div>
        <label for="email">Email</label>
        <input id="email" [value]="auth.user()?.email ?? ''" disabled />
        <small class="muted">Your email is your sign-in and can't be changed here.</small>
      </div>
      <div class="form-actions span-2">
        <button type="submit" class="primary" [disabled]="saving() || form.pristine">
          {{ saving() ? 'Saving…' : 'Save changes' }}
        </button>
        <a class="ghost" routerLink="../account">Change password</a>
      </div>
    </form>
    </div>
  `,
})
export class MemberProfile {
  protected readonly auth = inject(AuthService);
  protected readonly membership = inject(MembershipService);
  protected readonly requesting = signal(false);
  private readonly api = inject(AdminApi);
  private readonly toast = inject(ToastService);

  protected readonly member = signal<Member | null>(null);
  protected readonly openLoans = signal(0);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    fullName: [this.auth.user()?.fullName ?? '', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
  });

  constructor() {
    this.membership.refresh();
    this.api.getOne<Member>('members/me').subscribe({
      next: (m) => this.member.set(m),
      // "No membership yet" is shown as the request panel, not as an error
      error: (e: unknown) => (e instanceof ApiError ? undefined : this.loadError.set(errorMessage(e))),
    });
    this.api.list<Loan>('loans', 1, 100).subscribe({
      next: (r) => this.openLoans.set(r.data.filter((l) => !l.returnDate).length),
      error: () => undefined,
    });
    this.auth.loadCurrentUser().subscribe({
      next: (u) => this.form.reset({ fullName: u.fullName }),
      error: () => undefined,
    });
  }

  protected requestMembership(): void {
    this.requesting.set(true);
    this.membership.requestMembership().subscribe({
      next: () => {
        this.requesting.set(false);
        this.toast.success('Membership request sent.');
      },
      error: (e: unknown) => {
        this.requesting.set(false);
        this.toast.error(errorMessage(e));
        this.membership.refresh();
      },
    });
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    this.api.update<unknown>('auth', 'me', this.form.getRawValue()).subscribe({
      next: () => {
        this.auth.loadCurrentUser().subscribe({ error: () => undefined });
        this.saving.set(false);
        this.form.markAsPristine();
        this.toast.success('Profile updated.');
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.error.set(errorMessage(e));
      },
    });
  }
}
