import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AppConfigService } from '../../core/config/app-config';
import { OtpChallenge } from '../../core/models';
import { AuthService } from '../../core/services/auth.service';
import { apiError } from '../../core/utils/format';
import { PublicAgency, PublicApi } from '../public/public-api';
import { AuthBrandPanel } from './auth-brand-panel';
import { OtpStep } from './otp-step';

/** Buyers/tenants create an account with one agency (they join as a customer). */
@Component({
  selector: 'app-register',
  imports: [FormsModule, RouterLink, AuthBrandPanel, OtpStep],
  template: `
    <div class="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <app-auth-brand-panel />
      <div class="flex items-center justify-center bg-slate-50 px-4 py-10 dark:bg-brand-950">
        @if (challenge(); as c) {
          <div class="card w-full max-w-md p-8">
            <app-otp-step [challenge]="c" (verified)="enter()" (back)="leave()" />
          </div>
        } @else {
        <form class="card w-full max-w-lg p-8" (ngSubmit)="submit()">
          <h2 class="text-2xl font-black text-brand-900 dark:text-white">Create your account</h2>
          <p class="mt-1 mb-6 text-sm text-slate-500 dark:text-slate-400">Save homes, book viewings, make offers and pay online.</p>
          @if (error()) {<p class="mb-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700 dark:bg-red-500/10 dark:text-red-300">{{ error() }}</p>}
          <div class="grid gap-4 sm:grid-cols-2">
            @if (!config.isEnterprise()) {
              <div class="sm:col-span-2"><label class="label">Agency</label>
                <select class="input" name="org" [(ngModel)]="f.organization" required>
                  <option value="" disabled>Choose an agency</option>
                  @for (a of agencies(); track a.slug) {<option [value]="a.slug">{{ a.name }} — {{ a.city }}</option>}
                </select></div>
            }
            <div class="sm:col-span-2"><label class="label">Full name</label><input class="input" name="name" [(ngModel)]="f.name" required /></div>
            <div><label class="label">Email</label><input class="input" type="email" name="email" [(ngModel)]="f.email" required /></div>
            <div><label class="label">Phone</label><input class="input" name="phone" [(ngModel)]="f.phone" placeholder="+255…" /></div>
            <div class="sm:col-span-2"><label class="label">I am looking to</label>
              <div class="flex flex-wrap gap-2">
                @for (t of types; track t[0]) {<button type="button" class="chip" [class.chip-active]="f.type === t[0]" (click)="f.type = t[0]">{{ t[1] }}</button>}
              </div></div>
            <div><label class="label">Password</label><input class="input" type="password" name="password" [(ngModel)]="f.password" required minlength="8" /></div>
            <div><label class="label">Confirm password</label><input class="input" type="password" name="password_confirmation" [(ngModel)]="f.password_confirmation" required /></div>
          </div>
          <button class="btn btn-primary mt-6 w-full py-3" [disabled]="busy()">{{ busy() ? 'Creating account…' : 'Create account' }}</button>
          <p class="mt-4 text-center text-sm text-slate-500 dark:text-slate-400">Already have an account? <a routerLink="/login" class="font-bold text-brand-700 dark:text-brand-300">Sign in</a></p>
        </form>
        }
      </div>
    </div>
  `,
})
export class Register implements OnInit {
  private readonly auth = inject(AuthService);
  protected readonly config = inject(AppConfigService);
  private readonly api = inject(PublicApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly agencies = signal<PublicAgency[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly challenge = signal<OtpChallenge | null>(null);
  protected readonly types = [['buyer', 'Buy'], ['tenant', 'Rent'], ['investor', 'Invest'], ['seller', 'Sell'], ['landlord', 'Let my property']];
  f = { organization: '', name: '', email: '', phone: '', type: 'buyer', password: '', password_confirmation: '' };

  async ngOnInit(): Promise<void> {
    const pinned = this.config.organization()?.slug;
    if (pinned) {
      this.f.organization = pinned;
      return;
    }
    this.agencies.set((await this.api.agencies()).data);
    this.f.organization = this.route.snapshot.queryParamMap.get('agency') ?? this.agencies()[0]?.slug ?? '';
  }

  async submit(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      const challenge = await this.auth.register(this.f);
      if (challenge) {
        this.challenge.set(challenge);
        return;
      }
      await this.enter();
    } catch (e) {
      this.error.set(apiError(e));
    } finally {
      this.busy.set(false);
    }
  }

  async enter(): Promise<void> {
    void this.router.navigateByUrl(await this.auth.enterOrganization());
  }

  /** The account exists now; finishing later is just a normal sign-in (which emails a fresh code). */
  leave(): void {
    void this.router.navigateByUrl('/login');
  }
}
