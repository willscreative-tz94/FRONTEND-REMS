import { HttpClient, HttpEventType } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AppConfigService, DEFAULT_SPLASH_POSTER, DEFAULT_SPLASH_VIDEO, SplashConfig } from '../../core/config/app-config';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { apiError } from '../../core/utils/format';
import { Icon } from '../../shared/components/icon';

interface SplashAdmin extends SplashConfig {
  is_default_video: boolean;
  is_default_poster: boolean;
  updated_by: string | null;
  max_video_mb: number;
}

/**
 * Platform Console › Splash screen: the video every visitor sees when they
 * open REMS. Super admins upload an MP4/WebM loop and poster, set how dark
 * the overlay is, switch the video off, and word the marketplace headline.
 */
@Component({
  selector: 'app-splash-settings',
  imports: [FormsModule, DatePipe, Icon],
  template: `
    @if (s(); as cur) {
      <div class="grid gap-6 xl:grid-cols-[1.25fr_1fr]">
        <!-- Live preview -->
        <section class="card overflow-hidden">
          <div class="card-head flex items-center justify-between">
            <div>
              <h2 class="card-title">Live preview</h2>
              <p class="text-xs text-slate-500">What visitors see behind the opening story.</p>
            </div>
            <a href="/" target="_blank" rel="noopener" class="btn btn-ghost btn-sm"><app-icon name="eye" size="h-4 w-4" /> Open splash</a>
          </div>
          <div class="relative aspect-video overflow-hidden bg-brand-950">
            @if (videoEnabled()) {
              <video class="absolute inset-0 h-full w-full object-cover" [src]="previewVideo()" [attr.poster]="previewPoster()" autoplay muted loop playsinline></video>
            } @else if (previewPoster()) {
              <img class="absolute inset-0 h-full w-full object-cover" [src]="previewPoster()" alt="" />
            } @else {
              <div class="absolute inset-0 bg-[radial-gradient(120%_80%_at_10%_0%,var(--color-brand-700),transparent_60%),radial-gradient(90%_70%_at_100%_100%,var(--color-accent-700),transparent_60%)]"></div>
            }
            <div class="absolute inset-0" [style.background]="scrim()"></div>
            <div class="absolute inset-0 flex flex-col justify-center p-6 text-white sm:p-10">
              <span class="mb-3 inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold backdrop-blur"><span class="h-1.5 w-1.5 rounded-full bg-accent-400"></span>One platform for every agency</span>
              <p class="max-w-md text-2xl leading-tight font-black tracking-tight sm:text-4xl">{{ headline || 'From first listing to signed keys, in one place.' }}</p>
              <p class="mt-3 line-clamp-2 max-w-lg text-xs text-white/75 sm:text-sm">{{ lede || 'Listings, agents, buyers, viewings, offers, contracts, payments and commissions — each agency in its own secure, branded workspace.' }}</p>
              <div class="mt-5 grid max-w-lg grid-cols-4 gap-2">
                @for (n of [1, 2, 3, 4]; track n) {<span class="h-10 rounded-lg border border-white/15 bg-white/10 backdrop-blur" [class.!bg-white/20]="n === 2"></span>}
              </div>
            </div>
            @if (uploading()) {
              <div class="absolute inset-x-0 bottom-0 h-1.5 bg-white/10"><div class="h-full bg-accent-500 transition-all" [style.width.%]="progress()"></div></div>
            }
          </div>
          <div class="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-xs text-slate-500">
            <span class="inline-flex items-center gap-1"><app-icon name="video" size="h-3.5 w-3.5" /> {{ cur.is_default_video ? 'willsrems default video' : 'Custom video' }}{{ pendingVideo() ? ' → ' + pendingVideo()!.name + ' (unsaved)' : '' }}</span>
            @if (cur.version) {<span>Updated {{ cur.version | date: 'd MMM y, HH:mm' }}{{ cur.updated_by ? ' by ' + cur.updated_by : '' }}</span>}
          </div>
        </section>

        <!-- Controls -->
        <form class="card space-y-5 p-5" (ngSubmit)="save()">
          <div>
            <h2 class="card-title">Splash screen</h2>
            <p class="text-xs text-slate-500">Applies to the whole platform — every agency's opening screen uses this video.</p>
          </div>

          <div>
            <label class="label">Background video</label>
            <label
              class="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-slate-200 p-5 text-center transition hover:border-brand-400 hover:bg-brand-50/50 dark:border-white/10 dark:hover:bg-white/5"
              [class.!border-brand-500]="dragging()"
              (dragover)="$event.preventDefault(); dragging.set(true)"
              (dragleave)="dragging.set(false)"
              (drop)="onDrop($event)"
            >
              <app-icon name="upload" size="h-6 w-6" />
              <span class="text-sm font-bold">{{ pendingVideo()?.name || 'Drop an MP4 or WebM, or browse' }}</span>
              <span class="text-xs text-slate-500">Short silent loop, 1920×1080, up to {{ cur.max_video_mb }} MB</span>
              <input type="file" class="sr-only" accept="video/mp4,video/webm" (change)="pickVideo($event)" />
            </label>
            <div class="mt-2 flex flex-wrap gap-2">
              @if (pendingVideo()) {<button type="button" class="btn btn-ghost btn-sm" (click)="clearPendingVideo()">Discard new video</button>}
              @if (!cur.is_default_video) {<button type="button" class="btn btn-ghost btn-sm text-red-600" (click)="reset('video')">Reset to willsrems default</button>}
            </div>
          </div>

          <div>
            <label class="label">Poster image <span class="font-normal text-slate-400">(shown while the video loads)</span></label>
            <div class="flex items-center gap-3">
              <img [src]="previewPoster() || defaultPoster" alt="" class="h-14 w-24 rounded-lg object-cover ring-1 ring-slate-200 dark:ring-white/10" />
              <label class="btn btn-ghost btn-sm cursor-pointer"><app-icon name="photo" size="h-4 w-4" /> Choose image<input type="file" class="sr-only" accept="image/jpeg,image/png,image/webp" (change)="pickPoster($event)" /></label>
              @if (!cur.is_default_poster) {<button type="button" class="btn btn-ghost btn-sm text-red-600" (click)="reset('poster')">Reset</button>}
            </div>
          </div>

          <div class="flex items-center justify-between rounded-xl bg-slate-50 p-3 dark:bg-white/5">
            <div><p class="text-sm font-bold">Play video</p><p class="text-xs text-slate-500">Off shows the poster, or an animated brand gradient.</p></div>
            <button type="button" role="switch" [attr.aria-checked]="videoEnabled()" (click)="videoEnabled.set(!videoEnabled())"
              class="relative h-6 w-11 rounded-full transition" [class]="videoEnabled() ? 'bg-brand-600' : 'bg-slate-300 dark:bg-white/20'">
              <span class="absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition" [class.translate-x-5]="videoEnabled()"></span>
            </button>
          </div>

          <div>
            <div class="flex items-center justify-between"><label class="label" for="ov">Overlay darkness</label><span class="text-xs font-bold tabular-nums">{{ overlay() }}%</span></div>
            <input id="ov" type="range" min="0" max="90" step="5" class="w-full accent-brand-600" [ngModel]="overlay()" (ngModelChange)="overlay.set(+$event)" name="overlay" />
            <p class="text-xs text-slate-500">Darker keeps the text readable on bright footage.</p>
          </div>

          <div>
            <label class="label" for="hl">Marketplace headline <span class="font-normal text-slate-400">(optional)</span></label>
            <input id="hl" class="input" name="headline" [(ngModel)]="headline" maxlength="120" placeholder="From first listing to signed keys, in one place." />
          </div>
          <div>
            <label class="label" for="ld">Marketplace intro <span class="font-normal text-slate-400">(optional)</span></label>
            <textarea id="ld" class="input" rows="2" name="lede" [(ngModel)]="lede" maxlength="280" placeholder="Listings, agents, buyers, viewings…"></textarea>
            <p class="mt-1 text-xs text-slate-500">Shown to visitors on the willsrems marketplace. Signed-in users and agency storefronts keep their own personalised story.</p>
          </div>

          <div class="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-white/10">
            <button type="button" class="btn btn-ghost" (click)="revert()" [disabled]="uploading()">Undo changes</button>
            <button class="btn btn-primary" [disabled]="uploading()">{{ uploading() ? 'Uploading ' + progress() + '%…' : 'Save splash screen' }}</button>
          </div>
        </form>
      </div>
    } @else {
      <div class="card p-10 text-center text-sm text-slate-500">Loading splash settings…</div>
    }
  `,
})
export class SplashSettingsPanel implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly config = inject(AppConfigService);

  protected readonly defaultPoster = DEFAULT_SPLASH_POSTER;
  protected readonly s = signal<SplashAdmin | null>(null);
  protected readonly pendingVideo = signal<File | null>(null);
  protected readonly pendingPoster = signal<File | null>(null);
  private readonly pendingVideoUrl = signal<string | null>(null);
  private readonly pendingPosterUrl = signal<string | null>(null);
  protected readonly videoEnabled = signal(true);
  protected readonly overlay = signal(55);
  protected readonly uploading = signal(false);
  protected readonly progress = signal(0);
  protected readonly dragging = signal(false);
  headline = '';
  lede = '';

  protected readonly previewVideo = computed(() => this.pendingVideoUrl() || this.s()?.video_url || DEFAULT_SPLASH_VIDEO);
  protected readonly previewPoster = computed(() => this.pendingPosterUrl() || this.s()?.poster_url || (this.s()?.video_url || this.pendingVideo() ? null : DEFAULT_SPLASH_POSTER));
  /** Mirrors the splash scrim so the preview matches the real screen. */
  protected readonly scrim = computed(() => {
    const o = this.overlay() / 100;
    return `linear-gradient(180deg, rgb(4 12 26 / ${o * 0.6}) 0%, rgb(4 12 26 / ${o * 0.35}) 35%, rgb(4 12 26 / ${0.35 + o * 0.6}) 100%), linear-gradient(90deg, rgb(4 12 26 / ${0.25 + o * 0.5}) 0%, transparent 70%)`;
  });

  async ngOnInit(): Promise<void> {
    try {
      this.apply((await this.api.get<{ data: SplashAdmin }>('platform/splash')).data);
    } catch (e) {
      this.toast.error(apiError(e, 'Could not load splash settings.'));
    }
  }

  ngOnDestroy(): void {
    this.revokePreviews();
  }

  protected pickVideo(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.setVideo(input.files?.[0] ?? null);
    input.value = '';
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    this.setVideo(event.dataTransfer?.files?.[0] ?? null);
  }

  private setVideo(file: File | null): void {
    if (!file) return;
    if (!['video/mp4', 'video/webm'].includes(file.type)) {
      this.toast.error('Choose an MP4 or WebM video.');
      return;
    }
    const max = this.s()?.max_video_mb ?? 100;
    if (file.size > max * 1024 * 1024) {
      this.toast.error(`That video is ${(file.size / 1048576).toFixed(0)} MB — the limit is ${max} MB.`);
      return;
    }
    this.clearPendingVideo();
    this.pendingVideo.set(file);
    this.pendingVideoUrl.set(URL.createObjectURL(file));
    this.videoEnabled.set(true);
  }

  protected clearPendingVideo(): void {
    const url = this.pendingVideoUrl();
    if (url) URL.revokeObjectURL(url);
    this.pendingVideo.set(null);
    this.pendingVideoUrl.set(null);
  }

  protected pickPoster(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const old = this.pendingPosterUrl();
    if (old) URL.revokeObjectURL(old);
    this.pendingPoster.set(file);
    this.pendingPosterUrl.set(URL.createObjectURL(file));
  }

  protected revert(): void {
    const cur = this.s();
    if (cur) this.apply(cur);
  }

  save(): void {
    const body = new FormData();
    const video = this.pendingVideo();
    const poster = this.pendingPoster();
    if (video) body.append('video', video);
    if (poster) body.append('poster', poster);
    body.append('video_enabled', this.videoEnabled() ? '1' : '0');
    body.append('overlay', String(this.overlay()));
    body.append('headline', this.headline.trim());
    body.append('lede', this.lede.trim());

    this.uploading.set(true);
    this.progress.set(0);
    this.http.post<{ data: SplashAdmin; message: string }>(`${this.api.base}/platform/splash`, body, { reportProgress: true, observe: 'events' }).subscribe({
      next: (event) => {
        if (event.type === HttpEventType.UploadProgress && event.total) {
          this.progress.set(Math.round((event.loaded / event.total) * 100));
        } else if (event.type === HttpEventType.Response && event.body) {
          this.apply(event.body.data);
          this.toast.success(event.body.message);
        }
      },
      error: (e) => {
        this.uploading.set(false);
        this.toast.error(e?.status === 413 ? 'That file is larger than the server accepts. Start the API with `composer serve` (raises PHP upload limits).' : apiError(e));
      },
      complete: () => this.uploading.set(false),
    });
  }

  async reset(asset: 'video' | 'poster'): Promise<void> {
    if (!confirm(asset === 'video' ? 'Go back to the willsrems default splash video?' : 'Remove the custom poster image?')) return;
    try {
      const res = await this.api.delete<{ data: SplashAdmin; message: string }>(`platform/splash/${asset}`);
      this.apply(res.data);
      this.toast.success(res.message);
    } catch (e) {
      this.toast.error(apiError(e));
    }
  }

  private apply(data: SplashAdmin): void {
    this.revokePreviews();
    this.s.set(data);
    this.videoEnabled.set(data.video_enabled);
    this.overlay.set(data.overlay);
    this.headline = data.headline ?? '';
    this.lede = data.lede ?? '';
    const { video_url, video_type, poster_url, video_enabled, overlay, headline, lede, version } = data;
    this.config.setSplash({ video_url, video_type, poster_url, video_enabled, overlay, headline, lede, version });
  }

  private revokePreviews(): void {
    for (const url of [this.pendingVideoUrl(), this.pendingPosterUrl()]) if (url) URL.revokeObjectURL(url);
    this.pendingVideo.set(null);
    this.pendingPoster.set(null);
    this.pendingVideoUrl.set(null);
    this.pendingPosterUrl.set(null);
  }
}
