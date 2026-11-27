import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { AppConfigService } from '../../core/config/app-config';
import { Icon } from '../../shared/components/icon';

/** Left-hand brand panel shared by sign-in and registration (split login layout). */
@Component({
  selector: 'app-auth-brand-panel',
  imports: [Icon],
  template: `
    <div class="relative hidden h-full flex-col justify-between overflow-hidden bg-brand-950 p-10 text-white lg:flex">
      <div class="pointer-events-none absolute -top-32 -left-24 h-96 w-96 rounded-full bg-brand-500/45 blur-[90px]"></div>
      <div class="pointer-events-none absolute -right-24 -bottom-24 h-96 w-96 rounded-full bg-accent-500/35 blur-[90px]"></div>
      <div class="pointer-events-none absolute inset-0 opacity-[0.07]" style="background-image: linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px); background-size: 44px 44px"></div>

      <div class="relative">
        <img [src]="config.publicLogo()" alt="" class="h-14 w-14 rounded-2xl bg-white object-contain p-1 ring-1 ring-white/20" />
        <h1 class="mt-6 text-4xl font-black tracking-tight">{{ config.publicName() }}</h1>
        <p class="mt-2 max-w-sm text-white/70">
          {{ config.isEnterprise() ? (config.organization()?.brand?.tagline || 'Homes, viewings, offers and payments — all in one place.') : 'The real estate management system for agencies, agents and their clients.' }}
        </p>
      </div>

      <div class="relative max-w-md">
        <p class="text-xs font-extrabold tracking-[0.2em] text-accent-400 uppercase">How a deal moves</p>
        <div class="relative mt-4 h-28">
          @for (s of slides; track s.text; let i = $index) {
            <div class="absolute inset-0 flex items-start gap-4 transition-all duration-500" [class]="active() === i ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'">
              <span class="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15"><app-icon [name]="s.icon" size="h-6 w-6" />
                <span class="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-accent-500 text-[10px] font-black">{{ i + 1 }}</span></span>
              <p class="pt-1 text-lg leading-snug font-semibold">{{ s.text }}</p>
            </div>
          }
        </div>
        <div class="mt-2 flex gap-1.5">
          @for (s of slides; track s.text; let i = $index) {
            <button type="button" (click)="active.set(i)" class="h-1.5 rounded-full transition-all" [class]="active() === i ? 'w-8 bg-accent-400' : 'w-3 bg-white/30'" [attr.aria-label]="'Slide ' + (i + 1)"></button>
          }
        </div>
        <div class="mt-8 flex flex-wrap gap-2">
          @for (m of chips; track m) {<span class="rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold ring-1 ring-white/10">{{ m }}</span>}
        </div>
      </div>

      <p class="relative flex items-center gap-2 text-xs text-white/50"><app-icon name="shield" size="h-4 w-4" />
        {{ config.isEnterprise() ? 'willsrems · ' + config.poweredBy() : "Each agency's data is isolated in its own secure workspace · " + config.poweredBy() }}</p>
    </div>
  `,
})
export class AuthBrandPanel implements OnInit, OnDestroy {
  protected readonly config = inject(AppConfigService);
  protected readonly slides = [
    { icon: 'building', text: 'Agents list verified properties with photos, video and a map pin.' },
    { icon: 'calendar', text: 'Buyers book viewings online and chat with the agent.' },
    { icon: 'handshake', text: 'Offers are accepted, contracts e-signed and deposits paid online.' },
    { icon: 'coins', text: 'Commissions are calculated, approved and paid out automatically.' },
  ];
  protected readonly chips = ['Listings', 'Agents', 'CRM', 'Viewings', 'Payments', 'Contracts', 'Commissions', 'Reports'];
  protected readonly active = signal(0);
  private timer?: ReturnType<typeof setInterval>;

  ngOnInit(): void {
    this.timer = setInterval(() => this.active.update((a) => (a + 1) % this.slides.length), 3800);
  }

  ngOnDestroy(): void {
    clearInterval(this.timer);
  }
}
