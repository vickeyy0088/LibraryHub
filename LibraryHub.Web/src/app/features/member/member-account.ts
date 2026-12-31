import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { errorMessage } from '../../core/auth/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { MembershipService, roleLabel } from '../../core/auth/membership.service';
import { ToastService } from '../../shared/toast';
import { AdminApi } from '../admin/admin-api';

function matches(group: AbstractControl): ValidationErrors | null {
  return group.get('newPassword')?.value === group.get('confirmNewPassword')?.value
    ? null
    : { mismatch: true };
}

/** Account page for every role. Members edit their name on My profile instead. */
@Component({
  selector: 'app-member-account',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>My account</h1>
        <p class="muted">Your profile and password.</p>
      </div>
    </header>

    <div class="split">
    <section class="panel">
      <h2>Profile</h2>
      @if (auth.user(); as user) {
        <div class="profile-head">
          <span class="avatar" aria-hidden="true">{{ initials() }}</span>
          <div class="who">
            <strong>{{ user.fullName }}</strong>
            <span class="muted">{{ user.email }}</span>
          </div>
          <span class="roles">
            @for (r of user.roles; track r) {
              <span class="badge info">{{ label(r) }}</span>
            }
          </span>
        </div>
        <dl class="info-grid">
          <div class="info-tile">
            <dt>Account type</dt>
            <dd>{{ accountType(user.roles) }}</dd>
          </div>
          <div class="info-tile">
            <dt>Auto sign-out</dt>
            <dd>After 20 minutes idle</dd>
          </div>
          <div class="info-tile">
            <dt>Session</dt>
            <dd>Ends when you close the tab</dd>
          </div>
          <div class="info-tile">
            <dt>Password</dt>
            <dd>Update it using the form</dd>
          </div>
        </dl>
        @if (canEditName) {
          <form id="name-form" class="form-grid stack" [formGroup]="nameForm" (ngSubmit)="saveName()" novalidate>
            @if (nameError(); as e) {
              <p class="alert error span-2" role="alert">{{ e }}</p>
            }
            <div class="span-2">
              <label for="fullName">Full name</label>
              <input id="fullName" formControlName="fullName" maxlength="100" autocomplete="name" />
              @if (nameForm.controls.fullName.touched && nameForm.controls.fullName.invalid) {
                <small class="field-error">Enter 2 to 100 characters.</small>
              }
              <small class="muted">Your email is your sign-in and can't be changed here.</small>
            </div>
            <div class="form-actions span-2">
              <button type="submit" class="primary" [disabled]="savingName() || nameForm.pristine">
                {{ savingName() ? 'Saving…' : 'Save name' }}
              </button>
            </div>
          </form>
        }
      }
    </section>

    <form class="panel form-grid stack" [formGroup]="form" (ngSubmit)="save()" novalidate>
      <h2 class="span-2">Change password</h2>
      @if (error(); as e) {
        <p class="alert error span-2" role="alert">{{ e }}</p>
      }
      <div class="span-2">
        <label for="currentPassword">Current password</label>
        <input id="currentPassword" type="password" formControlName="currentPassword" autocomplete="current-password" />
      </div>
      <div>
        <label for="newPassword">New password</label>
        <input id="newPassword" type="password" formControlName="newPassword" autocomplete="new-password" />
        @if (form.controls.newPassword.touched && form.controls.newPassword.invalid) {
          <small class="field-error">At least 8 characters.</small>
        }
      </div>
      <div>
        <label for="confirmNewPassword">Confirm new password</label>
        <input id="confirmNewPassword" type="password" formControlName="confirmNewPassword" autocomplete="new-password" />
        @if (form.hasError('mismatch') && form.controls.confirmNewPassword.touched) {
          <small class="field-error">Passwords do not match.</small>
        }
      </div>
      <div class="info-tile span-2">
        <strong>Password rules</strong>
        <span class="muted">At least 8 characters, with an uppercase letter, a lowercase letter, a number and a symbol.</span>
        <span class="muted">You'll be signed out after the change.</span>
      </div>
      <div class="form-actions span-2">
        <button type="submit" class="primary" [disabled]="saving()">
          {{ saving() ? 'Saving…' : 'Update password' }}
        </button>
      </div>
    </form>
    </div>
  `,
})
export class MemberAccount {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(AdminApi);
  private readonly toast = inject(ToastService);
  private readonly membership = inject(MembershipService);

  protected accountType(roles: string[]): string {
    return roles.map((r) => this.label(r)).join(', ');
  }

  protected label(role: string): string {
    return roleLabel(role, this.membership.hasMembership());
  }

  protected readonly initials = computed(
    () =>
      (this.auth.user()?.fullName ?? '')
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join('') || '?',
  );

  protected readonly canEditName = this.auth.hasAnyRole('Admin', 'Librarian');
  protected readonly savingName = signal(false);
  protected readonly nameError = signal<string | null>(null);
  protected readonly nameForm = inject(NonNullableFormBuilder).group({
    fullName: [this.auth.user()?.fullName ?? '', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
  });

  protected saveName(): void {
    if (this.nameForm.invalid) {
      this.nameForm.markAllAsTouched();
      return;
    }
    this.savingName.set(true);
    this.nameError.set(null);
    this.api.update<unknown>('auth', 'me', this.nameForm.getRawValue()).subscribe({
      next: () => {
        this.auth.loadCurrentUser().subscribe({ error: () => undefined });
        this.savingName.set(false);
        this.nameForm.markAsPristine();
        this.toast.success('Profile updated.');
      },
      error: (e: unknown) => {
        this.savingName.set(false);
        this.nameError.set(errorMessage(e));
      },
    });
  }

  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      currentPassword: ['', [Validators.required]],
      newPassword: ['', [Validators.required, Validators.minLength(8)]],
      confirmNewPassword: ['', [Validators.required]],
    },
    { validators: matches },
  );

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    this.api.post('auth/change-password', this.form.getRawValue()).subscribe({
      next: () => {
        this.toast.success('Password updated. Please sign in again.');
        this.auth.logout();
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.error.set(errorMessage(e));
      },
    });
  }
}
