import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-forbidden',
  imports: [RouterLink],
  template: `
    <main class="auth-page">
      <section class="card">
        <h1>Access denied</h1>
        <p class="muted">Your account does not have permission to view this page.</p>
        <a routerLink="/dashboard">Back to dashboard</a>
      </section>
    </main>
  `,
})
export class Forbidden {}
