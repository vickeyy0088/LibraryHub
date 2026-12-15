import { Injectable, NgZone, effect, inject } from '@angular/core';
import { AuthService } from './auth.service';

export const IDLE_LIMIT_MS = 20 * 60 * 1000;
const ACTIVITY_KEY = 'libraryhub.lastActivity';
const CHECK_EVERY_MS = 15_000;
const WRITE_THROTTLE_MS = 5_000;
const EVENTS = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'] as const;

@Injectable({ providedIn: 'root' })
export class IdleLogoutService {
  private readonly auth = inject(AuthService);
  private readonly zone = inject(NgZone);

  private timer?: ReturnType<typeof setInterval>;
  private lastWrite = 0;
  private readonly onActivity = () => this.touch();

  constructor() {
    let restoredSession = true;
    effect(() => {
      if (this.auth.isAuthenticated()) {
        this.start(restoredSession);
      } else {
        this.stop();
        this.clearActivity();
      }
      restoredSession = false;
    });
  }

  private start(checkStale: boolean): void {
    if (this.timer) return;
    if (checkStale && this.idleFor() >= IDLE_LIMIT_MS) {
      this.expire();
      return;
    }
    this.touch(true);
    this.zone.runOutsideAngular(() => {
      EVENTS.forEach((e) => window.addEventListener(e, this.onActivity, { passive: true }));
      this.timer = setInterval(() => this.check(), CHECK_EVERY_MS);
    });
  }

  private stop(): void {
    if (!this.timer) return;
    clearInterval(this.timer);
    this.timer = undefined;
    EVENTS.forEach((e) => window.removeEventListener(e, this.onActivity));
  }

  private touch(force = false): void {
    const now = Date.now();
    if (!force && now - this.lastWrite < WRITE_THROTTLE_MS) return;
    this.lastWrite = now;
    try {
      sessionStorage.setItem(ACTIVITY_KEY, String(now));
    } catch {
      // storage unavailable
    }
  }

  private clearActivity(): void {
    try {
      sessionStorage.removeItem(ACTIVITY_KEY);
    } catch {
      // storage unavailable
    }
  }

  private idleFor(): number {
    try {
      const last = Number(sessionStorage.getItem(ACTIVITY_KEY));
      return last ? Date.now() - last : 0;
    } catch {
      return 0;
    }
  }

  private check(): void {
    if (this.idleFor() >= IDLE_LIMIT_MS) this.zone.run(() => this.expire());
  }

  private expire(): void {
    this.stop();
    this.auth.logout();
  }
}
