import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { finalize } from 'rxjs';
import { ConsultasBackServiceService } from '../../servicio/consultas-back-service.service';
import { NotificacionService } from '../../servicio/notificacion.service';

import { PasswordFieldComponent } from '../password-field/password-field.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [PasswordFieldComponent, CommonModule, RouterModule, ReactiveFormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ConsultasBackServiceService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificacionService);

  readonly loginForm = this.fb.nonNullable.group({
    dni: ['', [Validators.required, Validators.minLength(8)]],
    password: ['', Validators.required]
  });
  readonly recoveryForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]]
  });

  passwordVisible = false;
  isLoading = false;
  isRecovering = false;
  loginError = '';
  recoveryError = '';
  recoverySent = false;

  login(): void {
    if (this.isLoading) return;

    this.loginError = '';
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    const { dni, password } = this.loginForm.getRawValue();
    const tipoUsuario = 'Paciente';
    this.passwordVisible = false;
    this.isLoading = true;
    this.api.login({ dni, contra: password, tipoUsuario })
      .pipe(finalize(() => this.isLoading = false))
      .subscribe({
        next: users => {
          const user = users?.[0];
          if (!user?.dni) {
            this.loginError = 'El DNI o la contraseña son incorrectos.';
            return;
          }

          this.loginForm.controls.password.reset();
          sessionStorage.setItem('user', JSON.stringify({
            id: user.id,
            dni: user.dni,
            nombre: user.nombre,
            tipoUsuario,
            sessionToken: user.sessionToken
          }));
          this.notifications.mostrarExito('Ingreso exitoso');
          void this.router.navigateByUrl('/afiliado');
        },
        error: (error: HttpErrorResponse) => {
          this.loginError = [400, 401, 404].includes(error.status)
            ? 'El DNI o la contraseña son incorrectos.'
            : 'No pudimos iniciar sesión en este momento. Intentá de nuevo.';
        }
      });
  }

  recoverPassword(): void {
    if (this.isRecovering) return;

    this.recoveryError = '';
    this.recoverySent = false;
    const email = this.recoveryForm.controls.email;
    email.setValue(email.value.trim());
    if (this.recoveryForm.invalid) {
      this.recoveryForm.markAllAsTouched();
      return;
    }

    this.isRecovering = true;
    this.api.forgotPassword(email.value)
      .pipe(finalize(() => this.isRecovering = false))
      .subscribe({
        next: () => {
          this.recoveryForm.reset();
          this.recoverySent = true;
        },
        error: () => {
          this.recoveryError = 'No pudimos procesar la solicitud. Revisá el correo e intentá de nuevo.';
        }
      });
  }
}
