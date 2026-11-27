import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AppConfigService } from '../../core/config/app-config';
import { OtpChallenge } from '../../core/models';
import { AuthService } from '../../core/services/auth.service';
import { ThemeService } from '../../core/services/theme.service';
import { apiError } from '../../core/utils/format';
import { Icon } from '../../shared/components/icon';
import { AuthBrandPanel } from './auth-brand-panel';
import { OtpStep } from './otp-step';

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink, Icon, AuthBrandPanel, OtpStep],
  template: `
    <div class="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <app-auth-brand-panel />
      <div class="relative flex items-center justify-center bg-slate-50 px-4 py-10 dark:bg-brand-950">
        <div class="absolute top-4 right-4 flex gap-2">
          <a routerLink="/welcome" class="btn btn-ghost btn-sm">Browse listings</a>
          <button type="button" class="btn btn-ghost btn-sm" (click)="theme.toggle()" aria-label="Toggle theme"><app-icon [name]="theme.theme() === 'dark' ? 'sun' : 'moon'" size="h-4 w-4" /></button>
        </div>
        @if (challenge(); as c) {
          <div class="card w-full max-w-md p-8">
            <app-otp-step [challenge]="c" (verified)="enter()" (back)="challenge.set(null); password = ''" />
          </div>
        } @else {
        <form class="card w-full max-w-md p-8" (ngSubmit)="submit()">
          <img src="/willsrems-logo.png" alt="" class="mx-auto mb-3 h-12 w-12 rounded-xl lg:hidden" />
          <h2 class="text-center text-2xl font-black text-brand-900 dark:text-white">Welcome back</h2>
          <p class="mt-1 mb-6 text-center text-sm text-slate-500 dark:text-slate-400">Sign in to {{ config.isEnterprise() ? config.publicName() : 'your willsrems workspace' }}</p>
          @if (error()) {<p class="mb-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700 dark:bg-red-500/10 dark:text-red-300">{{ error() }}</p>}
          <label class="label" for="email">Email</label>
          <input id="email" class="input mb-4" type="email" name="email" [(ngModel)]="email" autocomplete="email" required />
          <label class="label" for="password">Password</label>
          <div class="relative mb-6">
            <input id="password" class="input pr-11" [type]="show() ? 'text' : 'password'" name="password" [(ngModel)]="password" autocomplete="current-password" required />
            <button type="button" (click)="show.set(!show())" class="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400" aria-label="Show password"><app-icon name="eye" size="h-4 w-4" /></button>
          </div>
          <button class="btn btn-primary w-full py-3" [disabled]="busy()">{{ busy() ? 'Signing in…' : 'Sign in' }}</button>
          <p class="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">Looking for a home? <a routerLink="/register" class="font-bold text-brand-700 dark:text-brand-300">Create a customer account</a></p>
          <details class="mt-6 rounded-xl bg-slate-50 p-3 text-xs text-slate-500 dark:bg-white/5 dark:text-slate-400">
            <summary class="cursor-pointer font-bold">Demo accounts (password Password123!)</summary>
            <ul class="mt-2 space-y-1">
              @for (d of demo; track d[0]) {<li><button type="button" class="font-semibold text-brand-700 hover:underline dark:text-brand-300" (click)="email = d[0]; password = 'Password123!'">{{ d[0] }}</button> — {{ d[1] }}</li>}
            </ul>
            <p class="mt-2">Sign-in codes are emailed. For demo inboxes, set <code>REMS_OTP_LOG_CODES=true</code> on the API and read the code from <code>storage/logs/laravel.log</code>.</p>
          </details>
          <p class="mt-4 flex items-center justify-center gap-1.5 text-xs text-slate-400"><app-icon name="shield" size="h-3.5 w-3.5" /> Protected by a one-time code sent to your email</p>
        </form>
        }
      </div>
    </div>
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly theme = inject(ThemeService);
  protected readonly config = inject(AppConfigService);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly show = signal(false);
  protected readonly challenge = signal<OtpChallenge | null>(null);
  protected readonly demo = [
    ['architectwills@gmail.com', 'super admin · owner of MMConnect Properties'],
    ['willscreativedesign@gmail.com', 'super admin · owner of Kilimanjaro Homes'],
    ['customer@rems.test', 'customer portal'],
  ];
  email = '';
  password = '';

  async submit(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      const challenge = await this.auth.login(this.email.trim(), this.password);
      if (challenge) {
        this.challenge.set(challenge);
        return;
      }
      await this.enter();
    } catch (e) {
      this.error.set(apiError(e, 'Sign-in failed.'));
    } finally {
      this.busy.set(false);
    }
  }

  async enter(): Promise<void> {
    void this.router.navigateByUrl(await this.auth.enterOrganization());
  }
}
