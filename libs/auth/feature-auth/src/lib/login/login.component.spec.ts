// spec: docs/specs/auth/01-firebase-authentication.md
// spec: docs/specs/sync/03-household-invite-link.md
// spec: docs/specs/pwa/02-pwa-back-navigation.md

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LoginComponent } from './login.component';
import { AuthService } from '@data-access-auth';
import { BF_PENDING_INVITE_CODE_KEY } from '@data-access-sync';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let component: LoginComponent;
  let mockAuthService: {
    loginWithEmail: ReturnType<typeof vi.fn>;
    loginWithGoogle: ReturnType<typeof vi.fn>;
    continueAsGuest: ReturnType<typeof vi.fn>;
    isLoading: ReturnType<typeof signal<boolean>>;
    errorMessage: ReturnType<typeof signal<string | null>>;
    currentUser: ReturnType<typeof signal<null>>;
  };
  let router: Router;

  beforeEach(async () => {
    mockAuthService = {
      loginWithEmail: vi.fn(),
      loginWithGoogle: vi.fn(),
      continueAsGuest: vi.fn(),
      isLoading: signal(false),
      errorMessage: signal<string | null>(null),
      currentUser: signal(null),
    };

    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: mockAuthService },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: {
                get: (key: string) => (key === 'returnUrl' ? '/settings' : null),
              },
            },
          },
        },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  // covers: docs/specs/auth/01-firebase-authentication.md#AC-1
  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-9
  it('should call loginWithEmail and navigate to returnUrl on valid form submission', async () => {
    mockAuthService.loginWithEmail.mockResolvedValueOnce(undefined);

    component.formModel.set({
      email: 'user@example.com',
      password: 'mypassword',
    });

    await component.onSubmit();

    expect(mockAuthService.loginWithEmail).toHaveBeenCalledWith({
      email: 'user@example.com',
      password: 'mypassword',
    });
    expect(router.navigateByUrl).toHaveBeenCalledWith('/settings', { replaceUrl: true });
  });

  // covers: docs/specs/auth/01-firebase-authentication.md#AC-1
  it('should validate email and required fields, disable submit when invalid, and mark touched on invalid submit', async () => {
    const submitBtn = fixture.nativeElement.querySelector(
      '.bf-login-form__submit',
    ) as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(true);

    component.formModel.set({
      email: 'invalid-email',
      password: '',
    });
    fixture.detectChanges();

    expect(component.loginForm().invalid()).toBe(true);
    expect(component.loginForm.email().getError('email')).toBeTruthy();
    expect(component.loginForm.password().getError('required')).toBeTruthy();
    expect(submitBtn.disabled).toBe(true);

    await component.onSubmit();
    fixture.detectChanges();

    expect(mockAuthService.loginWithEmail).not.toHaveBeenCalled();
    expect(component.loginForm.email().touched()).toBe(true);
    expect(component.loginForm.password().touched()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Wprowadź poprawny adres email');
    expect(fixture.nativeElement.textContent).toContain('Hasło jest wymagane');
  });

  // covers: docs/specs/auth/01-firebase-authentication.md#AC-4
  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-9
  it('should call loginWithGoogle and navigate on google sign in', async () => {
    mockAuthService.loginWithGoogle.mockResolvedValueOnce(undefined);

    await component.onGoogleSignIn();

    expect(mockAuthService.loginWithGoogle).toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/settings', { replaceUrl: true });
  });

  // covers: docs/specs/auth/01-firebase-authentication.md#AC-5
  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-9
  it('should call continueAsGuest and navigate on guest mode click', () => {
    component.onGuestMode();

    expect(mockAuthService.continueAsGuest).toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/settings', { replaceUrl: true });
  });

  // covers: docs/specs/sync/03-household-invite-link.md#AC-4
  it('should show pending invite banner when invite code exists in sessionStorage', () => {
    sessionStorage.setItem(BF_PENDING_INVITE_CODE_KEY, 'BF8899');
    const customFixture = TestBed.createComponent(LoginComponent);
    customFixture.detectChanges();

    const banner = customFixture.nativeElement.querySelector(
      '[data-testid="pending-invite-banner"]',
    );
    expect(banner).toBeTruthy();
    expect(banner.textContent).toContain('Dołączasz do gospodarstwa');
    sessionStorage.removeItem(BF_PENDING_INVITE_CODE_KEY);
  });
});
