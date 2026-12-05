// spec: docs/specs/auth/01-firebase-authentication.md
// spec: docs/specs/sync/03-household-invite-link.md

import { Component, inject, signal } from '@angular/core';
import {
  email,
  form,
  FormField,
  minLength,
  required,
  submit,
  validate,
} from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { getPendingInviteCode } from '@data-access-sync';
import { AuthContainerComponent } from '../container/auth-container.component';
import { AuthScreenStateService } from '../services/auth-screen-state.service';

type RegisterFormModel = {
  email: string;
  password: string;
  confirmPassword: string;
};

@Component({
  selector: 'auth-create-account',
  imports: [
    FormField,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    AuthContainerComponent,
  ],
  template: `
    <auth-container
      title="Budget Fort"
      subtitle="Utwórz nowe konto, aby bezpiecznie zarządzać budżetem"
      i18n-subtitle="@@auth.registerSubtitle"
      icon="person_add"
      [loading]="screenState.isLoading()"
      [errorMessage]="screenState.errorMessage()"
    >
      @if (hasPendingInvite()) {
        <div class="bf-create-account-form__invite-banner" data-testid="pending-invite-banner">
          <mat-icon class="bf-create-account-form__invite-icon">group_add</mat-icon>
          <span i18n="@@auth.pendingInviteBanner">
            Dołączasz do gospodarstwa domowego. Zaloguj się lub utwórz konto, aby uzyskać dostęp do
            wspólnego budżetu.
          </span>
        </div>
      }

      <form (submit)="onSubmit($event)" novalidate class="bf-create-account-form">
        <mat-form-field appearance="outline" class="bf-create-account-form__field">
          <mat-label i18n="@@auth.emailLabel">Adres email</mat-label>
          <input
            matInput
            type="email"
            [formField]="registerForm.email"
            placeholder="twoj@email.com"
            autocomplete="email"
          />
          @if (registerForm.email().getError('required') && registerForm.email().touched()) {
            <mat-error i18n="@@auth.emailRequired">Adres email jest wymagany</mat-error>
          }
          @if (registerForm.email().getError('email') && registerForm.email().touched()) {
            <mat-error i18n="@@auth.emailInvalid">Wprowadź poprawny adres email</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline" class="bf-create-account-form__field">
          <mat-label i18n="@@auth.passwordLabel">Hasło</mat-label>
          <input
            matInput
            [type]="screenState.hidePassword() ? 'password' : 'text'"
            [formField]="registerForm.password"
            autocomplete="new-password"
          />
          <button
            mat-icon-button
            matSuffix
            type="button"
            (click)="screenState.togglePasswordVisibility()"
            [attr.aria-label]="'Przełącz widoczność hasła'"
          >
            <mat-icon>{{ screenState.hidePassword() ? 'visibility_off' : 'visibility' }}</mat-icon>
          </button>
          @if (registerForm.password().getError('required') && registerForm.password().touched()) {
            <mat-error i18n="@@auth.passwordRequired">Hasło jest wymagane</mat-error>
          }
          @if (registerForm.password().getError('minLength') && registerForm.password().touched()) {
            <mat-error i18n="@@auth.passwordMinLength"
              >Hasło musi mieć co najmniej 8 znaków</mat-error
            >
          }
        </mat-form-field>

        <mat-form-field appearance="outline" class="bf-create-account-form__field">
          <mat-label i18n="@@auth.confirmPasswordLabel">Powtórz hasło</mat-label>
          <input
            matInput
            [type]="screenState.hideConfirmPassword() ? 'password' : 'text'"
            [formField]="registerForm.confirmPassword"
            autocomplete="new-password"
          />
          <button
            mat-icon-button
            matSuffix
            type="button"
            (click)="screenState.toggleConfirmPasswordVisibility()"
            [attr.aria-label]="'Przełącz widoczność hasła'"
          >
            <mat-icon>{{
              screenState.hideConfirmPassword() ? 'visibility_off' : 'visibility'
            }}</mat-icon>
          </button>
          @if (
            registerForm.confirmPassword().getError('required') &&
            registerForm.confirmPassword().touched()
          ) {
            <mat-error i18n="@@auth.confirmPasswordRequired"
              >Powtórzenie hasła jest wymagane</mat-error
            >
          }
          @if (
            registerForm.confirmPassword().getError('passwordMismatch') &&
            registerForm.confirmPassword().touched()
          ) {
            <mat-error i18n="@@auth.passwordMismatch">Hasła nie są identyczne</mat-error>
          }
        </mat-form-field>

        <button
          mat-flat-button
          color="primary"
          type="submit"
          class="bf-create-account-form__submit"
          [disabled]="registerForm().invalid() || screenState.isLoading()"
          i18n="@@auth.registerButton"
        >
          Zarejestruj się
        </button>
      </form>

      <div class="bf-create-account-form__footer">
        <span i18n="@@auth.alreadyHaveAccount">Masz już konto?</span>
        <a routerLink="/auth/login" i18n="@@auth.goToLogin"> Zaloguj się</a>
      </div>
    </auth-container>
  `,
  styleUrl: './create-account.component.scss',
})
export class CreateAccountComponent {
  readonly screenState = inject(AuthScreenStateService);

  readonly hasPendingInvite = signal<boolean>(!!getPendingInviteCode());

  readonly formModel = signal<RegisterFormModel>({
    email: '',
    password: '',
    confirmPassword: '',
  });

  readonly registerForm = form(this.formModel, (s) => {
    required(s.email);
    email(s.email);

    required(s.password);
    minLength(s.password, 8);

    required(s.confirmPassword);
    validate(s.confirmPassword, ({ value, valueOf }) => {
      const password = valueOf(s.password);
      const confirmPassword = value();
      return password && confirmPassword && password !== confirmPassword
        ? { kind: 'passwordMismatch' }
        : undefined;
    });
  });

  async onSubmit(event?: Event): Promise<void> {
    event?.preventDefault();
    if (this.registerForm().invalid()) {
      this.registerForm().markAsTouched();
      return;
    }

    await submit(this.registerForm, async () => {
      const { email: userEmail, password } = this.formModel();
      await this.screenState.registerWithEmail(userEmail, password);
    });
  }
}
