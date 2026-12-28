import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { errorMessage } from '../../../core/auth/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { BackButton } from '../../../shared/back-button';

const STRONG_PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return password === confirm ? null : { mismatch: true };
}

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, BackButton],
  template: `
    <main class="auth-page">
      <app-back-button [floating]="true" />
      <a class="home-btn" routerLink="/">
        <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
          <path d="M3 9.5 10 3l7 6.5V17h-4.5v-5h-5v5H3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
        </svg>
        Home
      </a>
      <a class="brand" routerLink="/" aria-label="LibraryHub home">
        <span class="brand-mark" aria-hidden="true">L</span>
        <span>Library<span class="brand-hub">Hub</span></span>
      </a>
      <form class="card" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <span class="eyebrow">Free for members</span>
        <h1>Create account</h1>
        <p class="muted">Join LibraryHub as a member.</p>

        @if (error()) {
          <p class="alert error" role="alert">{{ error() }}</p>
        }

        <label class="sr-only" for="fullName">Full name</label>
        <div class="field">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.500-6 8-6s8 2 8 6"/></svg>
          <input id="fullName" placeholder="Full name" type="text" formControlName="fullName" autocomplete="name" />
        </div>
        @if (showError('fullName')) {
          <small class="field-error">Enter your name (up to 100 characters).</small>
        }

        <label class="sr-only" for="email">Email address</label>
        <div class="field">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 7 9-7"/></svg>
          <input id="email" placeholder="Email address" type="email" formControlName="email" autocomplete="email" />
        </div>
        @if (showError('email')) {
          <small class="field-error">Enter a valid email address.</small>
        }

        <label class="sr-only" for="password">Password</label>
        <div class="field">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
          <input id="password" placeholder="Password" type="password" formControlName="password" autocomplete="new-password" />
        </div>
        @if (showError('password')) {
          <small class="field-error">
            At least 8 characters with an uppercase letter, lowercase letter, number and symbol.
          </small>
        }

        <label class="sr-only" for="confirmPassword">Confirm password</label>
        <div class="field">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
          <input
          id="confirmPassword" placeholder="Confirm password"
          type="password"
          formControlName="confirmPassword"
          autocomplete="new-password"
        />
        </div>
        @if (form.hasError('mismatch') && form.controls.confirmPassword.touched) {
          <small class="field-error">Passwords do not match.</small>
        }

        <button type="submit" class="primary" [disabled]="submitting()">
          {{ submitting() ? 'Creating account…' : 'Create account' }}
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
        </button>

        <p class="divider" aria-hidden="true">or</p>

        <p class="muted center">Already registered? <a routerLink="/login">Sign in</a></p>
      </form>
    </main>
  `,
})
export class Register {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      fullName: ['', [Validators.required, Validators.maxLength(100)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.pattern(STRONG_PASSWORD)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatch },
  );

  protected showError(name: 'fullName' | 'email' | 'password'): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { fullName, email, password } = this.form.getRawValue();
    this.submitting.set(true);
    this.error.set(null);

    this.auth.register({ fullName, email, password, role: 'Member' }).subscribe({
      next: () => void this.router.navigate(['/login'], { queryParams: { registered: 1 } }),
      error: (err: unknown) => {
        this.error.set(errorMessage(err));
        this.submitting.set(false);
      },
    });
  }
}
