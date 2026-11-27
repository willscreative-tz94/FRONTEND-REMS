import { Component, ElementRef, HostListener, OnDestroy, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Icon } from '../../shared/components/icon';
import { AppConfigService, DEFAULT_SPLASH_POSTER, DEFAULT_SPLASH_VIDEO } from '../../core/config/app-config';
import { AuthService } from '../../core/services/auth.service';
import { TenantService } from '../../core/services/tenant.service';
import { splashVariant } from './splash-variants';

const STEP_MS = { first: 1250, returning: 480 };
const HOLD_AFTER_LAST_MS = { first: 1500, returning: 380 };
const EXIT_TRANSITION_MS = 420;
const SEEN_KEY = 'rems_intro_seen';

/**
 * Opening screen: a full-bleed brand video (chosen by super admins in the
 * Platform Console, else the bundled REMS loop) behind a short, skippable
 * four-step story. The story is chosen for whoever is opening REMS (see
 * splash-variants): marketplace visitor, an enterprise agency's visitor,
 * agency staff, customer or platform owner — branded as the agency where
 * there is one.
 */
@Component({
  selector: 'app-splash',
  imports: [Icon],
  templateUrl: './splash.html',
  styleUrl: './splash.css',
})
export class Splash implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly tenant = inject(TenantService);
  private readonly config = inject(AppConfigService);
  private readonly video = viewChild<ElementRef<HTMLVideoElement>>('video');
  private timers: ReturnType<typeof setTimeout>[] = [];

  readonly settings = this.config.splash();
  readonly variant = splashVariant({
    user: this.auth.currentUser(),
    role: this.auth.role(),
    isPlatformOwner: this.auth.isPlatformOwner(),
    organization: this.tenant.current(),
    enterprise: this.config.organization(),
    platformName: this.config.platform().name,
    poweredBy: this.config.platform().powered_by,
    headline: this.settings.headline,
    lede: this.settings.lede,
  });
  readonly steps = this.variant.steps;
  readonly titleWords = this.variant.title.split(/\s+/);

  readonly showVideo = this.settings.video_enabled;
  readonly videoSrc = this.settings.video_url || DEFAULT_SPLASH_VIDEO;
  readonly videoType = this.settings.video_url ? this.settings.video_type || 'video/mp4' : 'video/webm';
  readonly posterSrc = this.settings.poster_url || (this.settings.video_url ? null : DEFAULT_SPLASH_POSTER);
  /** 0–0.9: how much the scrim darkens the video. */
  readonly overlay = Math.min(90, Math.max(0, this.settings.overlay)) / 100;

  readonly active = signal(-1);
  readonly done = computed(() => this.active() >= this.steps.length);
  readonly progress = computed(() => Math.max(0, Math.min(this.active() + 1, this.steps.length)) / this.steps.length);
  readonly leaving = signal(false);
  readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  readonly videoReady = signal(false);
  readonly paused = signal(this.reducedMotion);
  stepMs = STEP_MS.first;

  ngOnInit(): void {
    const returning = this.readSeen();
    this.writeSeen();

    if (this.reducedMotion) {
      this.active.set(this.steps.length);
      this.later(() => this.continue(), 2600);
      return;
    }

    this.stepMs = returning ? STEP_MS.returning : STEP_MS.first;
    this.steps.forEach((_, i) => this.later(() => this.active.set(i), 450 + i * this.stepMs));
    const finishAt = 450 + this.steps.length * this.stepMs;
    this.later(() => this.active.set(this.steps.length), finishAt);
    this.later(() => this.continue(), finishAt + (returning ? HOLD_AFTER_LAST_MS.returning : HOLD_AFTER_LAST_MS.first));
  }

  ngOnDestroy(): void {
    this.timers.forEach(clearTimeout);
  }

  onVideoReady(): void {
    this.videoReady.set(true);
    if (!this.paused()) void this.video()?.nativeElement.play().catch(() => undefined);
  }

  /** A broken custom video falls back to the animated background rather than a black screen. */
  onVideoError(): void {
    this.videoReady.set(false);
  }

  togglePlayback(): void {
    const el = this.video()?.nativeElement;
    if (!el) return;
    if (el.paused) {
      void el.play().catch(() => undefined);
      this.paused.set(false);
    } else {
      el.pause();
      this.paused.set(true);
    }
  }

  @HostListener('document:keydown', ['$event'])
  onKey(event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === 'Escape') this.continue();
  }

  continue(): void {
    if (this.leaving()) return;
    this.leaving.set(true);
    this.later(() => void this.router.navigateByUrl(this.variant.destination), EXIT_TRANSITION_MS);
  }

  private later(fn: () => void, ms: number): void {
    this.timers.push(setTimeout(fn, ms));
  }

  private readSeen(): boolean {
    try {
      return localStorage.getItem(SEEN_KEY) === '1';
    } catch {
      return false;
    }
  }

  private writeSeen(): void {
    try {
      localStorage.setItem(SEEN_KEY, '1');
    } catch {
      /* private mode: always the full intro */
    }
  }
}
