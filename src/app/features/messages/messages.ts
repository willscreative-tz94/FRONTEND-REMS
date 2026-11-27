import { DatePipe } from '@angular/common';
import { Component, ElementRef, OnDestroy, OnInit, effect, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Conversation, Message, Paginated } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { apiError, onImgError } from '../../core/utils/format';
import { Avatar } from '../../shared/components/avatar';
import { Icon } from '../../shared/components/icon';
import { FORMAT_PIPES } from '../../shared/pipes/format.pipes';

/** Customer ↔ agent inbox: thread list on the left, conversation on the right; polls for new messages. */
@Component({
  selector: 'app-messages',
  imports: [FormsModule, RouterLink, DatePipe, Avatar, Icon, ...FORMAT_PIPES],
  template: `
    <div class="flex h-[calc(100vh-4rem)]">
      <aside class="w-full shrink-0 flex-col border-r border-slate-200 bg-white sm:w-80 dark:border-slate-800 dark:bg-brand-900" [class]="id() ? 'hidden sm:flex' : 'flex'">
        <div class="border-b border-slate-100 p-4 dark:border-slate-800"><h1 class="text-lg font-extrabold text-brand-900 dark:text-white">Messages</h1>
          <input class="input mt-2" placeholder="Search" [(ngModel)]="q" (keyup.enter)="loadList()" /></div>
        <ul class="flex-1 overflow-y-auto">
          @for (c of list(); track c.id) {
            <li><a [routerLink]="['/messages', c.id]" class="flex gap-3 border-b border-slate-50 px-4 py-3 hover:bg-slate-50 dark:border-slate-800/60 dark:hover:bg-white/5" [class]="+id()! === c.id ? 'bg-brand-50 dark:bg-white/5' : ''">
              <app-avatar [name]="counterpart(c)" [src]="auth.isCustomer() ? c.agent?.user?.avatar_url : null" />
              <span class="min-w-0 flex-1">
                <span class="flex items-center justify-between gap-2"><span class="truncate text-sm font-bold">{{ counterpart(c) }}</span><span class="shrink-0 text-[10px] text-slate-400">{{ c.last_message_at | ago }}</span></span>
                <span class="block truncate text-xs font-semibold text-slate-600 dark:text-slate-300">{{ c.subject }}</span>
                <span class="flex items-center gap-2"><span class="block flex-1 truncate text-xs text-slate-500">{{ c.latest_message?.body }}</span>
                  @if (c.unread_count) {<span class="rounded-full bg-accent-500 px-1.5 text-[10px] font-bold text-white">{{ c.unread_count }}</span>}</span>
              </span>
            </a></li>
          } @empty {<li class="p-8 text-center text-sm text-slate-500">No conversations yet. Message an agent from any property page.</li>}
        </ul>
      </aside>

      <section class="min-w-0 flex-1 flex-col bg-slate-50 dark:bg-brand-950" [class]="id() ? 'flex' : 'hidden sm:flex'">
        @if (conv(); as c) {
          <header class="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-brand-900">
            <a routerLink="/messages" class="sm:hidden"><app-icon name="arrowLeft" /></a>
            <app-avatar [name]="counterpart(c)" />
            <div class="min-w-0 flex-1"><p class="truncate font-extrabold">{{ counterpart(c) }}</p><p class="truncate text-xs text-slate-500">{{ c.subject }}</p></div>
            @if (c.property) {<a [routerLink]="['/properties', c.property_id]" class="hidden items-center gap-2 rounded-xl border border-slate-200 p-1.5 pr-3 text-xs font-bold hover:bg-slate-50 md:flex dark:border-slate-700 dark:hover:bg-white/5">
              <img [src]="c.property.cover?.src || ''" (error)="onImgError($event)" class="h-8 w-10 rounded-lg object-cover" alt="" />{{ c.property.reference }}</a>}
            <button type="button" class="btn btn-ghost btn-sm" (click)="toggle()">{{ c.status === 'open' ? 'Close' : 'Reopen' }}</button>
          </header>
          <div #scroller class="flex-1 space-y-3 overflow-y-auto p-4 sm:p-6">
            @for (m of c.messages ?? []; track m.id) {
              <div class="flex" [class.justify-end]="mine(m)">
                <div class="max-w-[80%] rounded-2xl px-4 py-2.5 text-sm shadow-sm" [class]="mine(m) ? 'rounded-br-md bg-brand-600 text-white' : 'rounded-bl-md bg-white text-slate-800 dark:bg-brand-900 dark:text-slate-100'">
                  @if (!mine(m)) {<p class="mb-0.5 text-[11px] font-bold opacity-70">{{ m.sender?.name ?? c.customer?.name }}</p>}
                  <p class="whitespace-pre-line">{{ m.body }}</p>
                  <p class="mt-1 text-right text-[10px] opacity-60">{{ m.created_at | date: 'd MMM, HH:mm' }}@if (mine(m)) { · {{ m.read_at ? 'Read' : 'Sent' }}}</p>
                </div>
              </div>
            }
          </div>
          <form class="flex gap-2 border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-brand-900" (ngSubmit)="send()">
            <textarea class="input min-h-11 resize-none" rows="1" name="b" [(ngModel)]="body" placeholder="Write a message…" (keydown.enter)="onEnter($any($event))"></textarea>
            <button class="btn btn-primary" [disabled]="!body.trim() || busy()"><app-icon name="send" size="h-4 w-4" /></button>
          </form>
        } @else {
          <div class="flex flex-1 flex-col items-center justify-center gap-2 text-slate-400"><app-icon name="chat" size="h-12 w-12" /><p class="text-sm">Select a conversation</p></div>
        }
      </section>
    </div>
  `,
})
export class Messages implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);
  readonly id = input<string>();
  private readonly scroller = viewChild<ElementRef<HTMLDivElement>>('scroller');
  protected readonly list = signal<Conversation[]>([]);
  protected readonly conv = signal<Conversation | null>(null);
  protected readonly busy = signal(false);
  protected readonly onImgError = onImgError;
  private timer?: ReturnType<typeof setInterval>;
  q = '';
  body = '';

  constructor() {
    effect(() => {
      const id = this.id();
      id ? void this.open(id) : this.conv.set(null);
    });
  }

  async ngOnInit(): Promise<void> {
    await this.loadList();
    this.timer = setInterval(() => {
      if (this.id()) void this.open(this.id()!, true);
    }, 15000);
  }

  ngOnDestroy(): void {
    clearInterval(this.timer);
  }

  async loadList(): Promise<void> {
    this.list.set((await this.api.get<Paginated<Conversation>>('conversations', { q: this.q, per_page: 50 })).data);
  }

  async open(id: string, quiet = false): Promise<void> {
    try {
      const before = this.conv()?.messages?.length;
      this.conv.set((await this.api.get<{ data: Conversation }>(`conversations/${id}`)).data);
      if (!quiet || before !== this.conv()?.messages?.length) this.scrollDown();
      if (!quiet) void this.loadList();
    } catch {
      void this.router.navigateByUrl('/messages');
    }
  }

  counterpart(c: Conversation): string {
    return this.auth.isCustomer() ? (c.agent?.user?.name ?? 'Agency') : (c.customer?.name ?? 'Customer');
  }

  mine(m: Message): boolean {
    return m.sender_id === this.auth.currentUser()?.id;
  }

  async send(): Promise<void> {
    const text = this.body.trim();
    if (!text) return;
    this.busy.set(true);
    try {
      const res = await this.api.post<{ data: Message }>(`conversations/${this.id()}/messages`, { body: text });
      this.body = '';
      this.conv.update((c) => (c ? { ...c, status: 'open', messages: [...(c.messages ?? []), res.data] } : c));
      this.scrollDown();
      void this.loadList();
    } catch (e) {
      this.toast.error(apiError(e));
    } finally {
      this.busy.set(false);
    }
  }

  onEnter(e: KeyboardEvent): void {
    if (e.shiftKey) return;
    e.preventDefault();
    void this.send();
  }

  async toggle(): Promise<void> {
    await this.api.post(`conversations/${this.id()}/toggle`);
    await this.open(this.id()!);
  }

  private scrollDown(): void {
    setTimeout(() => {
      const el = this.scroller()?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    }, 30);
  }
}
