import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Payment, Sale } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { apiError, onImgError } from '../../core/utils/format';
import { Badge } from '../../shared/components/badge';
import { Icon } from '../../shared/components/icon';
import { FORMAT_PIPES } from '../../shared/pipes/format.pipes';
import { DEAL_STAGES } from './sale-list';

interface GatewayResult {
  status: string;
  message: string;
}

@Component({
  selector: 'app-sale-detail',
  imports: [FormsModule, RouterLink, DatePipe, Badge, Icon, ...FORMAT_PIPES],
  templateUrl: './sale-detail.html',
})
export class SaleDetail implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);
  readonly id = input.required<string>();

  protected readonly s = signal<Sale | null>(null);
  protected readonly modal = signal<'pay' | 'record' | 'contract' | 'transition' | null>(null);
  protected readonly busy = signal(false);
  protected readonly pending = signal<{ payment: Payment; gateway: GatewayResult } | null>(null);
  protected readonly stages = DEAL_STAGES;
  protected readonly onImgError = onImgError;

  protected readonly stageIndex = computed(() => DEAL_STAGES.indexOf(this.s()?.status ?? ''));
  protected readonly total = computed(() => Number(this.s()?.agreed_price ?? this.s()?.offer_amount ?? 0));
  protected readonly pct = computed(() => (this.total() ? Math.min(100, Math.round(((this.s()?.amount_paid ?? 0) / this.total()) * 100)) : 0));
  protected readonly canPay = computed(() => ['offer', 'negotiating', 'accepted', 'contract', 'completed'].includes(this.s()?.status ?? '') && (this.s()?.balance ?? 0) > 0);

  pay = { amount: 0, method: 'mobile_money', purpose: 'deposit', payer_phone: '' };
  rec = { amount: 0, method: 'bank_transfer', purpose: 'installment', provider_reference: '', paid_at: '' };
  contract = { type: 'sale_agreement', start_date: '', end_date: '' };
  next = { status: '', agreed_price: 0, note: '' };

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    this.s.set((await this.api.get<{ data: Sale }>(`sales/${this.id()}`)).data);
  }

  openPay(): void {
    const s = this.s()!;
    const deposit = Number(s.deposit_amount ?? 0);
    this.pay = {
      amount: s.amount_paid === 0 && deposit ? Math.min(deposit, s.balance) : s.balance,
      method: 'mobile_money',
      purpose: s.type === 'rental' ? (s.amount_paid ? 'rent' : 'deposit') : s.amount_paid === 0 ? 'deposit' : 'installment',
      payer_phone: this.auth.currentUser()?.phone ?? s.customer?.phone ?? '',
    };
    this.pending.set(null);
    this.modal.set('pay');
  }

  async startPayment(): Promise<void> {
    await this.run(async () => {
      const res = await this.api.post<{ data: Payment; gateway: GatewayResult }>('payments/initiate', { sale_id: this.s()!.id, ...this.pay });
      this.pending.set({ payment: res.data, gateway: res.gateway });
    }, false);
  }

  async confirmPayment(): Promise<void> {
    await this.run(async () => {
      await this.api.post(`payments/${this.pending()!.payment.id}/confirm`);
      this.toast.success('Payment received — receipt ready.');
      this.pending.set(null);
      await this.load();
    });
  }

  openRecord(): void {
    this.rec = { amount: this.s()!.balance, method: 'bank_transfer', purpose: 'installment', provider_reference: '', paid_at: new Date().toISOString().slice(0, 10) };
    this.modal.set('record');
  }

  async recordPayment(): Promise<void> {
    await this.run(async () => {
      await this.api.post('payments', { sale_id: this.s()!.id, ...this.rec });
      this.toast.success('Payment recorded.');
      await this.load();
    });
  }

  openTransition(status: string): void {
    this.next = { status, agreed_price: this.total(), note: '' };
    this.modal.set('transition');
  }

  async transition(): Promise<void> {
    await this.run(async () => {
      const res = await this.api.post<{ data: Sale }>(`sales/${this.id()}/transition`, this.next);
      this.s.set(res.data);
      this.toast.success(`Deal moved to ${this.next.status}.`);
    });
  }

  openContract(): void {
    const rental = this.s()!.type === 'rental';
    const today = new Date();
    this.contract = {
      type: rental ? 'lease_agreement' : this.s()!.status === 'accepted' ? 'sale_agreement' : 'offer_letter',
      start_date: rental ? today.toISOString().slice(0, 10) : '',
      end_date: rental ? new Date(today.getFullYear() + 1, today.getMonth(), today.getDate()).toISOString().slice(0, 10) : '',
    };
    this.modal.set('contract');
  }

  async createContract(): Promise<void> {
    await this.run(async () => {
      const res = await this.api.post<{ data: { id: number } }>('contracts', { sale_id: this.s()!.id, type: this.contract.type, start_date: this.contract.start_date || null, end_date: this.contract.end_date || null });
      void this.router.navigate(['/contracts', res.data.id]);
    });
  }

  async receipt(p: Payment): Promise<void> {
    await this.api.download(`payments/${p.id}/receipt`, `receipt-${p.reference}.pdf`);
  }

  private async run(fn: () => Promise<void>, close = true): Promise<void> {
    this.busy.set(true);
    try {
      await fn();
      if (close) this.modal.set(null);
    } catch (e) {
      this.toast.error(apiError(e));
    } finally {
      this.busy.set(false);
    }
  }
}
