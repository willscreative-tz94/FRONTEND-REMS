import { Component, computed, input, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { inject } from '@angular/core';
import { Media } from '../../core/models';
import { onImgError } from '../../core/utils/format';
import { Icon } from './icon';

/** Photo/video gallery: large stage + thumbnails; YouTube/Vimeo links play embedded. */
@Component({
  selector: 'app-gallery',
  imports: [Icon],
  template: `
    @if (items().length) {
      <div class="overflow-hidden rounded-3xl bg-brand-950">
        <div class="relative aspect-[16/8] w-full">
          @if (current(); as m) {
            @if (m.type === 'video' || m.type === 'virtual_tour') {
              @if (embed(m); as url) {
                <iframe [src]="url" class="h-full w-full" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="Property video"></iframe>
              } @else {
                <video [src]="m.src" controls class="h-full w-full bg-black object-contain"></video>
              }
            } @else {
              <img [src]="m.src" (error)="onImgError($event)" [alt]="m.caption || 'Property photo'" class="h-full w-full object-cover" />
            }
            @if (m.caption) {<span class="absolute bottom-3 left-3 rounded-lg bg-black/55 px-2.5 py-1 text-xs font-semibold text-white">{{ m.caption }}</span>}
          }
          @if (items().length > 1) {
            <button type="button" (click)="step(-1)" class="absolute top-1/2 left-3 -translate-y-1/2 rounded-full bg-white/90 p-2 text-brand-900 shadow-lg hover:bg-white" aria-label="Previous"><app-icon name="chevronLeft" /></button>
            <button type="button" (click)="step(1)" class="absolute top-1/2 right-3 -translate-y-1/2 rounded-full bg-white/90 p-2 text-brand-900 shadow-lg hover:bg-white" aria-label="Next"><app-icon name="chevronRight" /></button>
            <span class="absolute top-3 right-3 rounded-full bg-black/55 px-2.5 py-1 text-xs font-bold text-white">{{ index() + 1 }} / {{ items().length }}</span>
          }
        </div>
        @if (items().length > 1) {
          <div class="flex gap-2 overflow-x-auto bg-brand-950 p-2">
            @for (m of items(); track m.id; let i = $index) {
              <button type="button" (click)="index.set(i)" class="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl ring-2 transition" [class]="i === index() ? 'ring-accent-400' : 'ring-transparent opacity-70 hover:opacity-100'">
                @if (m.type === 'image' || m.type === 'floor_plan') {
                  <img [src]="m.src" (error)="onImgError($event)" alt="" class="h-full w-full object-cover" />
                } @else {
                  <span class="flex h-full w-full items-center justify-center bg-brand-800 text-white"><app-icon name="video" /></span>
                }
              </button>
            }
          </div>
        }
      </div>
    } @else {
      <div class="flex aspect-[16/7] items-center justify-center rounded-3xl bg-linear-to-br from-brand-800 to-brand-950 text-white/60"><app-icon name="photo" size="h-12 w-12" /></div>
    }
  `,
})
export class Gallery {
  private readonly sanitizer = inject(DomSanitizer);
  readonly media = input<Media[]>([]);
  protected readonly index = signal(0);
  protected readonly items = computed(() => this.media().filter((m) => m.src));
  protected readonly current = computed(() => this.items()[Math.min(this.index(), this.items().length - 1)]);
  protected readonly onImgError = onImgError;
  private readonly cache = new Map<string, SafeResourceUrl | null>();

  step(d: number): void {
    const n = this.items().length;
    this.index.update((i) => (i + d + n) % n);
  }

  embed(m: Media): SafeResourceUrl | null {
    const src = m.src ?? '';
    if (this.cache.has(src)) return this.cache.get(src)!;
    let url: string | null = null;
    const yt = src.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{11})/);
    const vimeo = src.match(/vimeo\.com\/(\d+)/);
    if (yt) url = `https://www.youtube-nocookie.com/embed/${yt[1]}`;
    else if (vimeo) url = `https://player.vimeo.com/video/${vimeo[1]}`;
    else if (m.type === 'virtual_tour' && /^https:\/\//.test(src)) url = src;
    const safe = url ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : null;
    this.cache.set(src, safe);
    return safe;
  }
}
