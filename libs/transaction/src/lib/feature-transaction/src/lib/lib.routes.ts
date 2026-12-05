// spec: docs/specs/budget/poprawa-ux-ui-mvp.md
import { Route } from '@angular/router';
import { HomePageScreen } from './home-screen/home-screen';
import { DashboardPageScreen } from './dashboard-screen/dashboard-screen';
import { categoryInitializerResolver } from './initializers/category-initializer';
import { SettingsPageScreen } from './settings-screen/settings-screen';
import { SettingsRecurringSectionComponent } from './settings-screen/settings-recurring-section/settings-recurring-section';
import { TransactionShellComponent } from './transaction-shell/transaction-shell';

export function createFeatureTransactionRoutes(extraChildren: Route[] = []): Route[] {
  return [
    {
      path: '',
      component: TransactionShellComponent,
      resolve: { categoriesInitialized: categoryInitializerResolver },
      children: [
        { path: '', redirectTo: 'home', pathMatch: 'full' },
        { path: 'home', component: HomePageScreen },
        { path: 'dashboard', component: DashboardPageScreen },
        { path: 'settings', component: SettingsPageScreen },
        { path: 'settings/recurring', component: SettingsRecurringSectionComponent },
        ...extraChildren,
      ],
    },
  ];
}

export const featureTransactionRoutes: Route[] = createFeatureTransactionRoutes();
