import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BackButton } from '../../shared/back-button';

@Component({
  selector: 'app-forbidden',
  imports: [RouterLink, BackButton],
  template: `
    <main class="auth-page">
      <app-back-button [floating]="true" />
      <a class="brand" routerLink="/" aria-label="LibraryHub home">
        <span class="brand-mark" aria-hidden="true">L</span>
        <span>Library<span class="brand-hub">Hub</span></span>
      </a>
      <section class="card">
        <h1>Access denied</h1>
        <p class="muted">Your account does not have permission to view this page.</p>
        <a class="primary" routerLink="/dashboard">Back to dashboard</a>
      </section>
    </main>
  `,
})
export class Forbidden {}
