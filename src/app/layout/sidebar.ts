import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Role } from '../core/models';
import { AppConfigService } from '../core/config/app-config';
import { AuthService } from '../core/services/auth.service';
import { TenantService } from '../core/services/tenant.service';
import { Avatar } from '../shared/components/avatar';
import { Icon } from '../shared/components/icon';
import { SidenavService } from './sidenav.service';

interface NavItem {
  label: string;
  path: string;
  icon: string;
  roles?: Role[];
  exact?: boolean;
}
interface NavGroup {
  label: string;
  accent: string;
  items: NavItem[];
}

const STAFF: Role[] = ['owner', 'admin', 'broker', 'agent'];
const ADMINS: Role[] = ['owner', 'admin'];

const GROUPS: NavGroup[] = [
  {
    label: 'Listings',
    accent: 'var(--color-brand-400)',
    items: [
      { label: 'Properties', path: '/properties', icon: 'building' },
      { label: 'Map search', path: '/map', icon: 'map' },
      { label: 'Saved homes', path: '/favorites', icon: 'heart', roles: ['customer'] },
    ],
  },
  {
    label: 'People',
    accent: '#38bdf8',
    items: [
      { label: 'Agents & brokers', path: '/agents', icon: 'badge' },
      { label: 'Customers', path: '/customers', icon: 'users', roles: STAFF },
      { label: 'Messages', path: '/messages', icon: 'chat' },
    ],
  },
  {
    label: 'Deals',
    accent: 'var(--color-accent-400)',
    items: [
      { label: 'Viewings', path: '/viewings', icon: 'calendar' },
      { label: 'Sales & offers', path: '/sales', icon: 'handshake' },
      { label: 'Payments', path: '/payments', icon: 'card' },
      { label: 'Contracts', path: '/contracts', icon: 'contract' },
      { label: 'Documents', path: '/documents', icon: 'folder' },
      { label: 'Commissions', path: '/commissions', icon: 'coins', roles: STAFF },
    ],
  },
  {
    label: 'Insights',
    accent: '#34d399',
    items: [{ label: 'Reports & analytics', path: '/reports', icon: 'chart', roles: ['owner', 'admin', 'broker'] }],
  },
  {
    label: 'Admin',
    accent: '#a78bfa',
    items: [
      { label: 'Verifications', path: '/admin/verifications', icon: 'shield', roles: ADMINS },
      { label: 'Users & roles', path: '/admin/members', icon: 'key', roles: ADMINS },
      { label: 'Agency & brand', path: '/admin/settings', icon: 'cog', roles: ADMINS },
      { label: 'Audit log', path: '/admin/audit', icon: 'list', roles: ADMINS },
    ],
  },
];

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, NgTemplateOutlet, Icon, Avatar],
  styleUrl: './sidebar.css',
  template: `
    <aside class="sidebar" [class.sidebar--collapsed]="!sidenav.open()">
      <a routerLink="/dashboard" class="sidebar__brand">
        <span class="sidebar__brand-mark"><img [src]="tenant.current()?.brand?.logo_url || '/willsrems-logo.png'" [alt]="tenant.current()?.name" /></span>
        <span class="sidebar__brand-text">
          <span class="sidebar__eyebrow">{{ config.platform().name }} · {{ roleLabel() }}</span>
          {{ tenant.current()?.brand?.display_name || tenant.current()?.name }}
        </span>
      </a>

      <nav class="sidebar__scroll">
        <ng-container *ngTemplateOutlet="link; context: { $implicit: { label: 'Dashboard', path: '/dashboard', icon: 'dashboard' } }" />
        @for (g of groups(); track g.label) {
          <div class="sidebar__group" [style.--group-accent]="g.accent">
            <p class="sidebar__section">{{ g.label }}</p>
            @for (item of g.items; track item.path) {
              <ng-container *ngTemplateOutlet="link; context: { $implicit: item }" />
            }
          </div>
        }
        @if (auth.isPlatformOwner()) {
          <div class="sidebar__group" style="--group-accent: #fbbf24">
            <p class="sidebar__section">Platform</p>
            <ng-container *ngTemplateOutlet="link; context: { $implicit: { label: 'Platform console', path: '/console', icon: 'console' } }" />
          </div>
        }
      </nav>

      <ng-template #link let-item>
        <a [routerLink]="item.path" routerLinkActive="sidebar__item--active" class="sidebar__item" [title]="item.label" (click)="sidenav.closeOnMobile()">
          <app-icon [name]="item.icon" size="h-5 w-5" />
          <span class="sidebar__label">{{ item.label }}</span>
        </a>
      </ng-template>

      @if (auth.currentUser(); as user) {
        <div class="sidebar__profile">
          <a routerLink="/profile" class="sidebar__profile-link" (click)="sidenav.closeOnMobile()" [title]="user.name">
            <app-avatar [name]="user.name" [src]="user.avatar_url" size="h-9 w-9" />
            <span class="sidebar__profile-info">
              <span class="sidebar__profile-name">{{ user.name }}</span>
              <span class="sidebar__profile-mail">{{ user.email }}</span>
            </span>
          </a>
          <button type="button" class="sidebar__logout" (click)="auth.logout()" title="Sign out"><app-icon name="logout" /></button>
        </div>
      }
    </aside>
  `,
})
export class Sidebar {
  protected readonly auth = inject(AuthService);
  protected readonly tenant = inject(TenantService);
  protected readonly sidenav = inject(SidenavService);
  protected readonly config = inject(AppConfigService);

  protected readonly roleLabel = computed(() => (this.auth.role() === 'customer' ? 'Client portal' : (this.auth.role() ?? 'platform')));
  protected readonly groups = computed(() => {
    const role = this.auth.role() as Role | null;
    return GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => !i.roles || (role && i.roles.includes(role))) })).filter((g) => g.items.length);
  });
}
