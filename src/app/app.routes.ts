import { Routes } from '@angular/router';
import { authGuard, guestGuard, platformGuard, roleGuard, storefrontGuard, tenantGuard } from './core/guards/guards';

const STAFF = ['owner', 'admin', 'broker', 'agent'];
const MANAGERS = ['owner', 'admin', 'broker'];
const ADMINS = ['owner', 'admin'];

export const routes: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./features/splash/splash').then((m) => m.Splash) },
  { path: 'welcome', canActivate: [storefrontGuard], loadComponent: () => import('./features/public/landing').then((m) => m.Landing) },
  { path: 'explore/:agency', canActivate: [storefrontGuard], loadComponent: () => import('./features/public/explore').then((m) => m.Explore) },
  { path: 'explore/:agency/:slug', canActivate: [storefrontGuard], loadComponent: () => import('./features/public/public-property').then((m) => m.PublicProperty) },
  { path: 'login', canActivate: [guestGuard], loadComponent: () => import('./features/auth/login').then((m) => m.Login) },
  { path: 'register', canActivate: [guestGuard], loadComponent: () => import('./features/auth/register').then((m) => m.Register) },
  { path: 'no-agency', canActivate: [authGuard], loadComponent: () => import('./features/auth/no-agency').then((m) => m.NoAgency) },
  {
    path: 'console',
    canActivate: [authGuard, platformGuard],
    loadComponent: () => import('./features/console/console').then((m) => m.Console),
  },
  {
    path: '',
    canActivate: [authGuard, tenantGuard],
    loadComponent: () => import('./layout/shell').then((m) => m.Shell),
    children: [
      { path: 'dashboard', loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard) },

      { path: 'properties', loadComponent: () => import('./features/properties/property-list').then((m) => m.PropertyList) },
      { path: 'properties/new', canActivate: [roleGuard], data: { roles: STAFF }, loadComponent: () => import('./features/properties/property-form').then((m) => m.PropertyForm) },
      { path: 'properties/:id', loadComponent: () => import('./features/properties/property-detail').then((m) => m.PropertyDetail) },
      { path: 'properties/:id/edit', canActivate: [roleGuard], data: { roles: STAFF }, loadComponent: () => import('./features/properties/property-form').then((m) => m.PropertyForm) },
      { path: 'map', loadComponent: () => import('./features/properties/property-map').then((m) => m.PropertyMap) },
      { path: 'favorites', loadComponent: () => import('./features/properties/favorites').then((m) => m.Favorites) },

      { path: 'agents', loadComponent: () => import('./features/agents/agent-list').then((m) => m.AgentList) },
      { path: 'agents/:id', loadComponent: () => import('./features/agents/agent-detail').then((m) => m.AgentDetail) },
      { path: 'customers', canActivate: [roleGuard], data: { roles: STAFF }, loadComponent: () => import('./features/customers/customer-list').then((m) => m.CustomerList) },
      { path: 'customers/:id', canActivate: [roleGuard], data: { roles: STAFF }, loadComponent: () => import('./features/customers/customer-detail').then((m) => m.CustomerDetail) },

      { path: 'viewings', loadComponent: () => import('./features/viewings/viewings').then((m) => m.Viewings) },
      { path: 'sales', loadComponent: () => import('./features/sales/sale-list').then((m) => m.SaleList) },
      { path: 'sales/:id', loadComponent: () => import('./features/sales/sale-detail').then((m) => m.SaleDetail) },
      { path: 'payments', loadComponent: () => import('./features/payments/payments').then((m) => m.Payments) },
      { path: 'contracts', loadComponent: () => import('./features/contracts/contract-list').then((m) => m.ContractList) },
      { path: 'contracts/:id', loadComponent: () => import('./features/contracts/contract-detail').then((m) => m.ContractDetail) },
      { path: 'documents', loadComponent: () => import('./features/documents/documents').then((m) => m.Documents) },
      { path: 'messages', loadComponent: () => import('./features/messages/messages').then((m) => m.Messages) },
      { path: 'messages/:id', loadComponent: () => import('./features/messages/messages').then((m) => m.Messages) },
      { path: 'commissions', canActivate: [roleGuard], data: { roles: STAFF }, loadComponent: () => import('./features/commissions/commissions').then((m) => m.Commissions) },
      { path: 'notifications', loadComponent: () => import('./features/notifications/notifications').then((m) => m.Notifications) },
      { path: 'reports', canActivate: [roleGuard], data: { roles: MANAGERS }, loadComponent: () => import('./features/reports/reports').then((m) => m.Reports) },

      { path: 'admin/verifications', canActivate: [roleGuard], data: { roles: ADMINS }, loadComponent: () => import('./features/admin/verifications').then((m) => m.Verifications) },
      { path: 'admin/members', canActivate: [roleGuard], data: { roles: ADMINS }, loadComponent: () => import('./features/admin/members').then((m) => m.Members) },
      { path: 'admin/settings', canActivate: [roleGuard], data: { roles: ADMINS }, loadComponent: () => import('./features/admin/settings').then((m) => m.Settings) },
      { path: 'admin/audit', canActivate: [roleGuard], data: { roles: ADMINS }, loadComponent: () => import('./features/admin/audit-log').then((m) => m.AuditLog) },
      { path: 'profile', loadComponent: () => import('./features/profile/profile').then((m) => m.Profile) },
    ],
  },
  { path: '**', redirectTo: '' },
];
