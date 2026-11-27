import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-no-agency',
  imports: [RouterLink],
  template: `
    <div class="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-brand-950">
      <div class="card max-w-md p-8 text-center">
        <img src="/willsrems-logo.png" class="mx-auto mb-4 h-12 w-12 rounded-xl" alt="" />
        <h1 class="text-xl font-black text-brand-900 dark:text-white">{{ suspended ? 'Agency suspended' : 'No agency yet' }}</h1>
        <p class="mt-2 text-sm text-slate-500 dark:text-slate-400">
          {{ suspended ? 'This agency has been suspended. Contact the willsrems platform administrator.' : 'Your account is not a member of any active agency. Ask an agency admin to add you, or register as a customer with an agency.' }}
        </p>
        <div class="mt-6 flex justify-center gap-2">
          <a routerLink="/welcome" class="btn btn-ghost">Browse listings</a>
          <button type="button" class="btn btn-primary" (click)="auth.logout()">Sign out</button>
        </div>
      </div>
    </div>
  `,
})
export class NoAgency {
  protected readonly auth = inject(AuthService);
  protected readonly suspended = inject(ActivatedRoute).snapshot.queryParamMap.get('reason') === 'suspended';
}
