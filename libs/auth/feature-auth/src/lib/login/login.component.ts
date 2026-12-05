// spec: docs/specs/auth/01-firebase-authentication.md
// spec: docs/specs/sync/03-household-invite-link.md

import { Component, inject, signal } from '@angular/core';
import { email, form, FormField, required, submit } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { getPendingInviteCode } from '@data-access-sync';
import { GoogleSignInButtonComponent } from '@ui-auth';
import { AuthContainerComponent } from '../container/auth-container.component';
import { AuthScreenStateService } from '../services/auth-screen-state.service';

type LoginFormModel = {
  email: string;
  password: string;
};

@Component({
  selector: 'auth-login',
  imports: [
    FormField,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    GoogleSignInButtonComponent,
    AuthContainerComponent,
  ],
  template: `
    <auth-container
      title="Budget Fort"
      subtitle="Zaloguj się, aby zarządzać swoim budżetem"
      i18n-subtitle="@@auth.loginSubtitle"
      logoImage="images/login-screen-logo.png"
      backgroundImage="images/login-screen-logo.png"
      [loading]="screenState.isLoading()"
      [errorMessage]="screenState.errorMessage()"
    >
      @if (hasPendingInvite()) {
        <div class="bf-login-form__invite-banner" data-testid="pending-invite-banner">
          <mat-icon class="bf-login-form__invite-icon">group_add</mat-icon>
          <span i18n="@@auth.pendingInviteBanner">
            Dołączasz do gospodarstwa domowego. Zaloguj się lub utwórz konto, aby uzyskać dostęp do
            wspólnego budżetu.
          </span>
        </div>
      }

      <form (submit)="onSubmit($event)" novalidate class="bf-login-form">
        <mat-form-field appearance="outline" class="bf-login-form__field">
          <mat-label i18n="@@auth.emailLabel">Adres email</mat-label>
          <input
            matInput
            type="email"
            [formField]="loginForm.email"
            placeholder="twoj@email.com"
            autocomplete="email"
          />
          @if (loginForm.email().getError('required') && loginForm.email().touched()) {
            <mat-error i18n="@@auth.emailRequired">Adres email jest wymagany</mat-error>
          }
          @if (loginForm.email().getError('email') && loginForm.email().touched()) {
            <mat-error i18n="@@auth.emailInvalid">Wprowadź poprawny adres email</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline" class="bf-login-form__field">
          <mat-label i18n="@@auth.passwordLabel">Hasło</mat-label>
          <input
            matInput
            [type]="screenState.hidePassword() ? 'password' : 'text'"
            [formField]="loginForm.password"
            autocomplete="current-password"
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
          @if (loginForm.password().getError('required') && loginForm.password().touched()) {
            <mat-error i18n="@@auth.passwordRequired">Hasło jest wymagane</mat-error>
          }
        </mat-form-field>

        <button
          mat-flat-button
          color="primary"
          type="submit"
          class="bf-login-form__submit"
          [disabled]="loginForm().invalid() || screenState.isLoading()"
          i18n="@@auth.loginButton"
        >
          Zaloguj się
        </button>
      </form>

      <div class="bf-login-form__divider">
        <span i18n="@@auth.orDivider">lub</span>
      </div>

      <auth-google-sign-in-button
        [loading]="screenState.isLoading()"
        (clicked)="onGoogleSignIn()"
      ></auth-google-sign-in-button>

      <div class="bf-login-form__divider">
        <span i18n="@@auth.orDivider">lub</span>
      </div>

      <button
        mat-stroked-button
        type="button"
        class="bf-login-form__guest-btn bf-auth-page__guest-btn"
        (click)="onContinueAsGuest()"
        i18n="@@auth.continueAsGuest"
      >
        Używaj lokalnie (bez logowania)
      </button>

      <div class="bf-login-form__footer">
        <span i18n="@@auth.dontHaveAccount">Nie masz konta?</span>
        <a routerLink="/auth/register" i18n="@@auth.goToRegister"> Zarejestruj się</a>
      </div>
    </auth-container>
  `,
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  readonly screenState = inject(AuthScreenStateService);

  readonly hasPendingInvite = signal<boolean>(!!getPendingInviteCode());

  readonly formModel = signal<LoginFormModel>({
    email: '',
    password: '',
  });

  readonly loginForm = form(this.formModel, (s) => {
    required(s.email);
    email(s.email);
    required(s.password);
  });

  async onSubmit(event?: Event): Promise<void> {
    event?.preventDefault();
    if (this.loginForm().invalid()) {
      this.loginForm().markAsTouched();
      return;
    }

    await submit(this.loginForm, async () => {
      const { email: userEmail, password } = this.formModel();
      await this.screenState.loginWithEmail(userEmail, password);
    });
  }

  async onGoogleSignIn(): Promise<void> {
    await this.screenState.loginWithGoogle();
  }

  onContinueAsGuest(): void {
    this.screenState.continueAsGuest();
  }

  onGuestMode(): void {
    this.onContinueAsGuest();
  }
}
