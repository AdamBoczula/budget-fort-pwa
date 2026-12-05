// spec: docs/specs/auth/01-firebase-authentication.md

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CreateAccountComponent } from './create-account.component';
import { AuthService } from '@data-access-auth';
import { Router, provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('CreateAccountComponent', () => {
  let fixture: ComponentFixture<CreateAccountComponent>;
  let component: CreateAccountComponent;
  let mockAuthService: {
    registerWithEmail: ReturnType<typeof vi.fn>;
    isLoading: ReturnType<typeof signal<boolean>>;
    errorMessage: ReturnType<typeof signal<string | null>>;
  };
  let router: Router;

  beforeEach(async () => {
    mockAuthService = {
      registerWithEmail: vi.fn(),
      isLoading: signal(false),
      errorMessage: signal<string | null>(null),
    };

    await TestBed.configureTestingModule({
      imports: [CreateAccountComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: mockAuthService }],
    }).compileComponents();

    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(CreateAccountComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  // covers: docs/specs/auth/01-firebase-authentication.md#AC-3
  it('should call registerWithEmail and navigate to verify-email on valid registration', async () => {
    mockAuthService.registerWithEmail.mockResolvedValueOnce(undefined);

    component.formModel.set({
      email: 'newuser@example.com',
      password: 'password123',
      confirmPassword: 'password123',
    });

    await component.onSubmit();

    expect(mockAuthService.registerWithEmail).toHaveBeenCalledWith({
      email: 'newuser@example.com',
      password: 'password123',
    });
    expect(router.navigate).toHaveBeenCalledWith(['/auth/verify-email'], {
      queryParams: { email: 'newuser@example.com' },
    });
  });

  it('should fail validation if passwords do not match', () => {
    component.formModel.set({
      email: 'newuser@example.com',
      password: 'password123',
      confirmPassword: 'differentpassword',
    });

    expect(component.registerForm().valid()).toBe(false);
    expect(component.registerForm.confirmPassword().getError('passwordMismatch')).toBeTruthy();
  });

  it('should fail validation for invalid email or short password and render mat-error when touched', async () => {
    component.formModel.set({
      email: 'not-an-email',
      password: 'short',
      confirmPassword: 'other',
    });
    fixture.detectChanges();

    expect(component.registerForm.email().getError('email')).toBeTruthy();
    expect(component.registerForm.password().getError('minLength')).toBeTruthy();
    expect(component.registerForm.confirmPassword().getError('passwordMismatch')).toBeTruthy();

    await component.onSubmit();
    fixture.detectChanges();

    expect(mockAuthService.registerWithEmail).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Wprowadź poprawny adres email');
    expect(fixture.nativeElement.textContent).toContain('Hasło musi mieć co najmniej 8 znaków');
    expect(fixture.nativeElement.textContent).toContain('Hasła nie są identyczne');
  });
});
