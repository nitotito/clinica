import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { ConsultasBackServiceService } from '../../servicio/consultas-back-service.service';
import { PasswordFieldComponent } from '../password-field/password-field.component';

@Component({
  selector: 'app-staff',
  standalone: true,
  imports: [PasswordFieldComponent, ReactiveFormsModule],
  templateUrl: './staff.component.html',
  styleUrl: './staff.component.scss'
})
export class StaffComponent {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ConsultasBackServiceService);
  private readonly router = inject(Router);
  private readonly invalidCredentials = 'El DNI, la contraseña o el perfil seleccionado son incorrectos.';
  private readonly doctorNotEnabled = 'Tu perfil médico todavía no está habilitado. Contactá a recepción para que lo habiliten.';

  readonly loginForm = this.fb.nonNullable.group({
    dni: ['', [Validators.required, Validators.minLength(8)]],
    password: ['', Validators.required],
    tipoUsuario: ['', Validators.required]
  });

  passwordVisible = false;
  isLoading = false;
  loginError = '';

  onLogin(): void {
    if (this.isLoading) return;

    if (this.loginForm.invalid) {
      this.loginError = 'Seleccioná tu perfil e ingresá un DNI de al menos 8 dígitos y tu contraseña.';
      return;
    }

    this.loginError = '';
    const { dni, password, tipoUsuario } = this.loginForm.getRawValue();
    this.passwordVisible = false;
    this.isLoading = true;
    this.api.login({ dni, contra: password, tipoUsuario })
      .pipe(finalize(() => this.isLoading = false))
      .subscribe({
        next: users => {
          const user = users?.[0];
          if (!user?.dni) {
            this.loginError = this.invalidCredentials;
            return;
          }

          this.loginForm.controls.password.reset();
          if (tipoUsuario === 'medico' && user.habilitacion === 'false') {
            sessionStorage.removeItem('user');
            this.loginError = this.doctorNotEnabled;
            return;
          }

          sessionStorage.setItem('user', JSON.stringify({
            id: user.id,
            dni: user.dni,
            nombre: user.nombre,
            tipoUsuario,
            sessionToken: user.sessionToken
          }));
          void this.router.navigateByUrl(tipoUsuario === 'medico' ? '/medico' : '/admin');
        },
        error: (error: HttpErrorResponse) => {
          if (tipoUsuario === 'medico' && error.status === 403 && error.error?.mensaje === 'El profesional no está habilitado.') {
            this.loginError = this.doctorNotEnabled;
            return;
          }

          this.loginError = [400, 401, 404].includes(error.status)
            ? this.invalidCredentials
            : 'No pudimos iniciar sesión en este momento. Intentá de nuevo.';
        }
      });
  }
}
