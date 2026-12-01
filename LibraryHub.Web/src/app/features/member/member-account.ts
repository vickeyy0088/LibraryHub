import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { errorMessage } from '../../core/auth/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { AdminApi } from '../admin/admin-api';

function matches(group: AbstractControl): ValidationErrors | null {
  return group.get('newPassword')?.value === group.get('confirmNewPassword')?.value
    ? null
    : { mismatch: true };
}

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

    <section class="panel">
      <h2>Profile</h2>
      @if (auth.user(); as user) {
        <dl class="kv">
          <dt>Name</dt>
          <dd>{{ user.fullName }}</dd>
          <dt>Email</dt>
          <dd>{{ user.email }}</dd>
          <dt>Role</dt>
          <dd>
            @for (r of user.roles; track r) {
              <span class="badge">{{ r }}</span>
            }
          </dd>
        </dl>
      }
    </section>

    <form class="panel form-grid" [formGroup]="form" (ngSubmit)="save()" novalidate>
      <h2 class="span-2">Change password</h2>
      @if (message(); as m) {
        <p class="alert success span-2" role="status">{{ m }}</p>
      }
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
      <div class="form-actions span-2">
        <button type="submit" class="primary" [disabled]="saving()">
          {{ saving() ? 'Saving…' : 'Update password' }}
        </button>
      </div>
    </form>
  `,
})
export class MemberAccount {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(AdminApi);

  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly message = signal<string | null>(null);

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
    this.message.set(null);
    this.api.post('auth/change-password', this.form.getRawValue()).subscribe({
      next: () => {
        this.saving.set(false);
        this.message.set('Password updated.');
        this.form.reset();
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.error.set(errorMessage(e));
      },
    });
  }
}
