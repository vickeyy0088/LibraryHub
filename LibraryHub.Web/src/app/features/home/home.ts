import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { dashboardUrlFor } from '../../core/auth/role-home';

@Component({
  selector: 'app-home',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.html',
  styleUrls: ['./home.scss', './home-hero.scss'],
})
export class Home {
  protected readonly auth = inject(AuthService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => {
      this.revealOnScroll();
      this.pauseOffscreenAnimations();
    });
  }

  protected dashboardUrl(): string {
    return dashboardUrlFor(this.auth.user()?.roles ?? []);
  }

  /** Pauses the endless hero and shelf animations while they are scrolled out of view. */
  private pauseOffscreenAnimations(): void {
    const root = this.host.nativeElement;
    if (!('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        entry.target.classList.toggle('offscreen', !entry.isIntersecting);
      }
    });
    root.querySelectorAll<HTMLElement | SVGElement>('.hero-art, .shelf').forEach((el) => observer.observe(el));
    this.destroyRef.onDestroy(() => observer.disconnect());
  }

  private revealOnScroll(): void {
    const root = this.host.nativeElement;
    const targets = root.querySelectorAll<HTMLElement>('.reveal');
    if (!('IntersectionObserver' in window)) return;

    root.classList.add('reveal-ready');
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('in');
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.15 },
    );
    targets.forEach((el) => observer.observe(el));
    this.destroyRef.onDestroy(() => observer.disconnect());
  }
}
