import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { errorMessage } from '../../../core/auth/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { BackButton } from '../../../shared/back-button';

@Component({
  selector: 'app-login',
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
        <span class="eyebrow">Welcome back <span aria-hidden="true">👋</span></span>
        <h1>Sign in</h1>
        <p class="muted">Welcome back to LibraryHub.</p>

        @if (registered) {
          <p class="alert success" role="status">Account created. You can sign in now.</p>
        }
        @if (error()) {
          <p class="alert error" role="alert">{{ error() }}</p>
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
          <input
          id="password" placeholder="Password"
          type="password"
          formControlName="password"
          autocomplete="current-password"
        />
        </div>
        @if (showError('password')) {
          <small class="field-error">Password is required.</small>
        }

        <button type="submit" class="primary" [disabled]="submitting()">
          {{ submitting() ? 'Signing in…' : 'Sign in' }}
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
        </button>

        <p class="divider" aria-hidden="true">or</p>

        <p class="muted center">
          New here? <a routerLink="/register">Create an account</a>
        </p>
      </form>
    </main>
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly registered = this.route.snapshot.queryParamMap.has('registered');
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  protected showError(name: 'email' | 'password'): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }
 
  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true); 
    this.error.set(null);

    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => void this.router.navigateByUrl(this.returnUrl()),
      error: (err: unknown) => {
        this.error.set(errorMessage(err));
        this.submitting.set(false);
      },
    });
  }

  private returnUrl(): string {
    const url = this.route.snapshot.queryParamMap.get('returnUrl');
    return url && url.startsWith('/') && !url.startsWith('//') ? url : '/dashboard';
  }
}
