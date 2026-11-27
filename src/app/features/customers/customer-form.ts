import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Agent, Customer } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { apiError } from '../../core/utils/format';

/** Modal form to add or edit a customer (lead). */
@Component({
  selector: 'app-customer-form',
  imports: [FormsModule],
  template: `
    <div class="modal-backdrop" (click)="closed.emit()">
      <form class="modal max-w-2xl space-y-4" (click)="$event.stopPropagation()" (ngSubmit)="save()">
        <h2 class="text-lg font-extrabold">{{ customer() ? 'Edit customer' : 'New customer' }}</h2>
        <div class="grid gap-3 sm:grid-cols-2">
          <div class="sm:col-span-2"><label class="label">Full name</label><input class="input" name="n" [(ngModel)]="f.name" required /></div>
          <div><label class="label">Email</label><input class="input" type="email" name="e" [(ngModel)]="f.email" /></div>
          <div><label class="label">Phone</label><input class="input" name="p" [(ngModel)]="f.phone" /></div>
          <div><label class="label">Type</label><select class="input" name="t" [(ngModel)]="f.type">@for (t of ['buyer','tenant','investor','seller','landlord']; track t) {<option [value]="t" class="capitalize">{{ t }}</option>}</select></div>
          <div><label class="label">Status</label><select class="input" name="s" [(ngModel)]="f.status">@for (t of ['lead','active','negotiating','closed','lost']; track t) {<option [value]="t">{{ t }}</option>}</select></div>
          <div><label class="label">Source</label><select class="input" name="so" [(ngModel)]="f.source">@for (t of ['website','referral','walk-in','social','portal','phone']; track t) {<option [value]="t">{{ t }}</option>}</select></div>
          <div><label class="label">Assigned agent</label><select class="input" name="a" [(ngModel)]="f.assigned_agent_id"><option [ngValue]="null">— Me —</option>@for (a of agents(); track a.id) {<option [ngValue]="a.id">{{ a.user?.name }}</option>}</select></div>
          <div><label class="label">Budget min</label><input class="input" type="number" name="bmin" [(ngModel)]="f.budget_min" /></div>
          <div><label class="label">Budget max</label><input class="input" type="number" name="bmax" [(ngModel)]="f.budget_max" /></div>
          <div><label class="label">Preferred type</label><input class="input" name="pt" [(ngModel)]="f.preferred_type" placeholder="house, apartment…" /></div>
          <div><label class="label">Bedrooms</label><input class="input" type="number" name="pb" [(ngModel)]="f.preferred_bedrooms" /></div>
          <div class="sm:col-span-2"><label class="label">Preferred locations</label><input class="input" name="pl" [(ngModel)]="f.preferred_locations" placeholder="Masaki, Oyster Bay" /></div>
          <div><label class="label">National ID</label><input class="input" name="nid" [(ngModel)]="f.national_id" /></div>
          <div><label class="label">KYC</label><select class="input" name="k" [(ngModel)]="f.kyc_status"><option value="pending">Pending</option><option value="verified">Verified</option><option value="rejected">Rejected</option></select></div>
          <div class="sm:col-span-2"><label class="label">Notes</label><textarea class="input" rows="3" name="no" [(ngModel)]="f.notes"></textarea></div>
        </div>
        <div class="flex justify-end gap-2"><button type="button" class="btn btn-ghost" (click)="closed.emit()">Cancel</button><button class="btn btn-primary" [disabled]="busy()">Save</button></div>
      </form>
    </div>
  `,
})
export class CustomerForm implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  readonly customer = input<Customer | null>(null);
  readonly saved = output<Customer>();
  readonly closed = output<void>();
  protected readonly agents = signal<Agent[]>([]);
  protected readonly busy = signal(false);
  f: Record<string, unknown> = { name: '', email: '', phone: '', type: 'buyer', status: 'lead', source: 'walk-in', assigned_agent_id: null, budget_min: null, budget_max: null, preferred_type: '', preferred_bedrooms: null, preferred_locations: '', national_id: '', kyc_status: 'pending', notes: '' };

  async ngOnInit(): Promise<void> {
    const c = this.customer();
    if (c) for (const k of Object.keys(this.f)) this.f[k] = (c as unknown as Record<string, unknown>)[k] ?? this.f[k];
    this.agents.set((await this.api.get<{ data: Agent[] }>('agents', { all: 1 })).data);
  }

  async save(): Promise<void> {
    this.busy.set(true);
    try {
      const c = this.customer();
      const res = c ? await this.api.patch<{ data: Customer }>(`customers/${c.id}`, this.f) : await this.api.post<{ data: Customer }>('customers', this.f);
      this.toast.success('Customer saved.');
      this.saved.emit(res.data);
    } catch (e) {
      this.toast.error(apiError(e));
    } finally {
      this.busy.set(false);
    }
  }
}
