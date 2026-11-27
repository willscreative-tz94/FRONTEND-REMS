import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppConfigService } from '../../core/config/app-config';
import { AuthService } from '../../core/services/auth.service';
import { ThemeService } from '../../core/services/theme.service';
import { Icon } from '../../shared/components/icon';

@Component({
  selector: 'app-public-header',
  imports: [RouterLink, Icon],
  template: `
    <header class="sticky top-0 z-30 border-b border-white/10 bg-brand-950/85 text-white backdrop-blur-md">
      <div class="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-8">
        <a [routerLink]="home()" class="flex items-center gap-2.5">
          <img [src]="logo() || '/willsrems-logo.png'" alt="" class="h-9 w-9 rounded-xl bg-white object-contain p-0.5" />
          <span class="leading-tight"><span class="block text-sm font-extrabold">{{ name() }}</span><span class="block text-[10px] font-bold tracking-[0.18em] text-white/55 uppercase">{{ sub() }}</span></span>
        </a>
        <span class="flex-1"></span>
        <button type="button" (click)="theme.toggle()" class="flex h-9 w-9 items-center justify-center rounded-full text-white/80 hover:bg-white/10" aria-label="Toggle theme"><app-icon [name]="theme.theme() === 'dark' ? 'sun' : 'moon'" /></button>
        @if (auth.isAuthenticated()) {
          <a routerLink="/dashboard" class="btn btn-sm bg-white text-brand-900 hover:bg-brand-50">Open workspace</a>
        } @else {
          <a routerLink="/login" class="btn btn-sm text-white/90 hover:bg-white/10">Sign in</a>
          <a routerLink="/register" [queryParams]="agency() ? { agency: agency() } : {}" class="btn btn-sm bg-accent-500 text-white hover:bg-accent-600">Create account</a>
        }
      </div>
    </header>
  `,
})
export class PublicHeader {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  private readonly config = inject(AppConfigService);
  readonly name = input(this.config.publicName());
  readonly sub = input(this.config.isEnterprise() ? this.config.poweredBy() : 'Real Estate Management');
  readonly logo = input<string | null>(this.config.organization()?.brand.logo_url ?? null);
  readonly agency = input<string | null>(this.config.organization()?.slug ?? null);
  readonly home = input<string>('/welcome');
}
