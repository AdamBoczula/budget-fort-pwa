// spec: docs/specs/pwa/02-pwa-back-navigation.md

import { ValueProvider } from '@angular/core';
import { MAT_DIALOG_DEFAULT_OPTIONS } from '@angular/material/dialog';
import { appConfig } from './app.config';

describe('appConfig', () => {
  it('should configure application providers', () => {
    expect(appConfig.providers).toBeDefined();
    expect(appConfig.providers?.length).toBeGreaterThan(0);
  });

  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-1
  it('should configure MAT_DIALOG_DEFAULT_OPTIONS with closeOnNavigation disabled', () => {
    const provider = appConfig.providers?.find(
      (p): p is ValueProvider =>
        typeof p === 'object' &&
        p !== null &&
        'provide' in p &&
        p.provide === MAT_DIALOG_DEFAULT_OPTIONS,
    );

    expect(provider).toBeDefined();
    expect(provider?.useValue).toEqual({ closeOnNavigation: false });
  });
});
