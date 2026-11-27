import { Component, ElementRef, OnDestroy, OnInit, computed, inject, input, output, signal, viewChildren } from '@angular/core';
import { OtpChallenge } from '../../core/models';
import { AuthService } from '../../core/services/auth.service';
import { apiError } from '../../core/utils/format';
import { Icon } from '../../shared/components/icon';

/**
 * Second sign-in step: the one-time code emailed to the user. Digit boxes
 * with paste / SMS-style autofill, auto-submit when complete, a resend
 * countdown and an expiry timer. Emits `verified` once the session is set.
 */
@Component({
  selector: 'app-otp-step',
  imports: [Icon],
  template: `
    <div class="text-center">
      <span class="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100 dark:bg-white/5 dark:text-brand-300 dark:ring-white/10">
        <app-icon name="shield" size="h-7 w-7" />
      </span>
      <h2 class="text-2xl font-black text-brand-900 dark:text-white">{{ current().purpose === 'verify_email' ? 'Confirm your email' : 'Check your email' }}</h2>
      <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
        We sent a {{ current().length }}-digit code to <span class="font-bold text-slate-700 dark:text-slate-200">{{ current().email }}</span>.
      </p>
    </div>

    @if (error()) {
      <p class="mt-5 rounded-xl bg-red-50 p-3 text-center text-sm font-semibold text-red-700 dark:bg-red-500/10 dark:text-red-300" role="alert">{{ error() }}</p>
    }
    @if (notice()) {
      <p class="mt-5 rounded-xl bg-emerald-50 p-3 text-center text-sm font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300" role="status">{{ notice() }}</p>
    }

    <form class="mt-6" (submit)="$event.preventDefault(); submit()">
      <fieldset class="flex justify-center gap-2 sm:gap-3" [disabled]="busy()" aria-label="One-time code">
        @for (d of digits(); track $index; let i = $index) {
          <input
            #box
            class="h-14 w-11 rounded-xl border border-slate-200 bg-white text-center font-mono text-2xl font-black text-brand-900 shadow-sm transition outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 sm:w-12 dark:border-white/10 dark:bg-white/5 dark:text-white"
            [class.!border-red-400]="error()"
            [value]="d"
            inputmode="numeric"
            pattern="[0-9]*"
            maxlength="1"
            [attr.autocomplete]="i === 0 ? 'one-time-code' : 'off'"
            [attr.aria-label]="'Digit ' + (i + 1)"
            (input)="onInput(i, $event)"
            (keydown)="onKey(i, $event)"
            (paste)="onPaste($event)"
            (focus)="select($event)"
          />
        }
      </fieldset>

      <button class="btn btn-primary mt-6 w-full py-3" [disabled]="busy() || !complete()">{{ busy() ? 'Verifying…' : 'Verify and continue' }}</button>
    </form>

    <div class="mt-5 flex items-center justify-between text-sm">
      <button type="button" class="font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white" (click)="back.emit()">← Use a different account</button>
      @if (resendIn() > 0) {
        <span class="text-slate-400 tabular-nums">Resend in {{ resendIn() }}s</span>
      } @else {
        <button type="button" class="font-bold text-brand-700 hover:underline dark:text-brand-300" [disabled]="busy()" (click)="resend()">Resend code</button>
      }
    </div>

    <p class="mt-6 flex items-center justify-center gap-1.5 text-xs text-slate-400 tabular-nums">
      <app-icon name="clock" size="h-3.5 w-3.5" />
      @if (expiresIn() > 0) { Code expires in {{ mmss(expiresIn()) }} } @else { Code expired — request a new one }
    </p>
  `,
})
export class OtpStep implements OnInit, OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly boxes = viewChildren<ElementRef<HTMLInputElement>>('box');

  readonly challenge = input.required<OtpChallenge>();
  readonly verified = output<void>();
  readonly back = output<void>();

  protected readonly current = signal<OtpChallenge>({ otp_required: true, challenge: '', purpose: 'login', email: '', expires_in: 0, resend_in: 0, length: 6 });
  protected readonly digits = signal<string[]>([]);
  protected readonly complete = computed(() => this.digits().every((d) => d !== ''));
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly resendIn = signal(0);
  protected readonly expiresIn = signal(0);
  private timer?: ReturnType<typeof setInterval>;

  ngOnInit(): void {
    this.start(this.challenge());
    this.timer = setInterval(() => {
      this.resendIn.update((s) => Math.max(0, s - 1));
      this.expiresIn.update((s) => Math.max(0, s - 1));
    }, 1000);
    setTimeout(() => this.focus(0));
  }

  ngOnDestroy(): void {
    clearInterval(this.timer);
  }

  private start(c: OtpChallenge): void {
    this.current.set(c);
    this.digits.set(Array.from({ length: c.length || 6 }, () => ''));
    this.resendIn.set(c.resend_in);
    this.expiresIn.set(c.expires_in);
  }

  protected onInput(i: number, event: Event): void {
    const el = event.target as HTMLInputElement;
    const value = el.value.replace(/\D/g, '');
    if (value.length > 1) {
      // Autofill / fast typing dropped several digits into one box.
      this.fill(value, i);
      return;
    }
    this.setDigit(i, value);
    el.value = value;
    if (value && i < this.digits().length - 1) this.focus(i + 1);
    this.autoSubmit();
  }

  protected onKey(i: number, event: KeyboardEvent): void {
    if (event.key === 'Backspace' && !this.digits()[i] && i > 0) {
      event.preventDefault();
      this.setDigit(i - 1, '');
      this.focus(i - 1);
    } else if (event.key === 'ArrowLeft' && i > 0) {
      this.focus(i - 1);
    } else if (event.key === 'ArrowRight' && i < this.digits().length - 1) {
      this.focus(i + 1);
    }
  }

  protected onPaste(event: ClipboardEvent): void {
    const text = event.clipboardData?.getData('text') ?? '';
    if (!/\d/.test(text)) return;
    event.preventDefault();
    this.fill(text.replace(/\D/g, ''), 0);
  }

  protected select(event: FocusEvent): void {
    (event.target as HTMLInputElement).select();
  }

  private fill(value: string, from: number): void {
    const next = [...this.digits()];
    for (let k = 0; k < value.length && from + k < next.length; k++) next[from + k] = value[k];
    this.digits.set(next);
    this.boxes().forEach((b, idx) => (b.nativeElement.value = next[idx]));
    this.focus(Math.min(from + value.length, next.length - 1));
    this.autoSubmit();
  }

  private setDigit(i: number, value: string): void {
    this.digits.update((d) => d.map((x, idx) => (idx === i ? value : x)));
    this.error.set('');
  }

  private focus(i: number): void {
    this.boxes()[i]?.nativeElement.focus();
  }

  private autoSubmit(): void {
    if (this.complete() && !this.busy()) void this.submit();
  }

  async submit(): Promise<void> {
    if (!this.complete() || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      await this.auth.verifyOtp(this.current().challenge, this.digits().join(''));
      this.verified.emit();
    } catch (e) {
      this.error.set(apiError(e, 'That code could not be verified.'));
      this.digits.set(this.digits().map(() => ''));
      this.boxes().forEach((b) => (b.nativeElement.value = ''));
      setTimeout(() => this.focus(0));
    } finally {
      this.busy.set(false);
    }
  }

  async resend(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      this.start(await this.auth.resendOtp(this.current().challenge));
      this.boxes().forEach((b) => (b.nativeElement.value = ''));
      this.notice.set(`A new code is on its way to ${this.current().email}.`);
      setTimeout(() => this.focus(0));
    } catch (e) {
      this.error.set(apiError(e, 'Could not send a new code.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected mmss(s: number): string {
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
}
