import { Injectable, inject, signal } from '@angular/core';
import { AppNotification, Paginated } from '../models';
import { ApiService } from './api.service';

/** Bell menu state: polls the unread count while signed in. */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly api = inject(ApiService);
  readonly unread = signal(0);
  readonly latest = signal<AppNotification[]>([]);
  private timer: ReturnType<typeof setInterval> | null = null;

  start(): void {
    if (this.timer) return;
    void this.refresh();
    this.timer = setInterval(() => void this.refreshCount(), 45000);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async refresh(): Promise<void> {
    try {
      const res = await this.api.get<Paginated<AppNotification> & { unread_count: number }>('notifications', { per_page: 8 });
      this.latest.set(res.data);
      this.unread.set(res.unread_count);
    } catch {
      /* ignore */
    }
  }

  async refreshCount(): Promise<void> {
    try {
      this.unread.set((await this.api.get<{ count: number }>('notifications/unread-count')).count);
    } catch {
      /* ignore */
    }
  }

  async markRead(n: AppNotification): Promise<void> {
    if (n.read_at) return;
    await this.api.post(`notifications/${n.id}/read`);
    n.read_at = new Date().toISOString();
    this.unread.update((u) => Math.max(0, u - 1));
    this.latest.update((l) => [...l]);
  }

  async markAllRead(): Promise<void> {
    await this.api.post('notifications/read-all');
    this.unread.set(0);
    this.latest.update((l) => l.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })));
  }
}
