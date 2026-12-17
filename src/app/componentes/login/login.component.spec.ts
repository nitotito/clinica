import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { loginUser } from '../../entidades/loginUser';
import { ConsultasBackServiceService } from '../../servicio/consultas-back-service.service';
import { NotificacionService } from '../../servicio/notificacion.service';
import { RegistroComponent } from '../registro/registro.component';
import { StaffComponent } from '../staff/staff.component';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  let api: jasmine.SpyObj<ConsultasBackServiceService>;

  beforeEach(async () => {
    api = jasmine.createSpyObj('ConsultasBackServiceService', ['login', 'forgotPassword']);
    await TestBed.configureTestingModule({
      imports: [LoginComponent, StaffComponent, RegistroComponent],
      providers: [
        provideRouter([]),
        { provide: ConsultasBackServiceService, useValue: api },
        { provide: NotificacionService, useValue: jasmine.createSpyObj('NotificacionService', ['mostrarExito']) }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('shows and hides the password without submitting the form', () => {
    const input: HTMLInputElement = fixture.nativeElement.querySelector('#password');
    const toggle: HTMLButtonElement = fixture.nativeElement.querySelector('.password-toggle');
    expect(input.type).toBe('password');

    toggle.click();
    fixture.detectChanges();
    expect(input.type).toBe('text');

    toggle.click();
    fixture.detectChanges();
    expect(input.type).toBe('password');
    expect(api.login).not.toHaveBeenCalled();
  });

  it('renders the eye inside the Staff password field and only changes visibility', () => {
    const staff = TestBed.createComponent(StaffComponent);
    staff.detectChanges();

    const input: HTMLInputElement = staff.nativeElement.querySelector('#staff-password');
    const toggle: HTMLButtonElement = staff.nativeElement.querySelector('.password-toggle');
    const fieldBounds = input.getBoundingClientRect();
    const toggleBounds = toggle.getBoundingClientRect();

    expect(input.type).toBe('password');
    expect(toggleBounds.left).toBeGreaterThan(fieldBounds.left);
    expect(toggleBounds.right).toBeLessThanOrEqual(fieldBounds.right);
    expect(toggleBounds.top).toBeGreaterThanOrEqual(fieldBounds.top);
    expect(toggleBounds.bottom).toBeLessThanOrEqual(fieldBounds.bottom);

    toggle.click();
    staff.detectChanges();
    expect(input.type).toBe('text');
    expect(toggle.getAttribute('aria-label')).toBe('Ocultar contraseña');
    expect(api.login).not.toHaveBeenCalled();
  });

  it('toggles the registration password and confirmation independently', async () => {
    const registration = TestBed.createComponent(RegistroComponent);
    const register = spyOn(registration.componentInstance, 'registraUsuario');
    registration.detectChanges();
    await registration.whenStable();

    const root: HTMLElement = registration.nativeElement;
    const password = root.querySelector<HTMLInputElement>('#registration-password')!;
    const confirmation = root.querySelector<HTMLInputElement>('#registration-confirm-password')!;
    const passwordToggle = root.querySelector<HTMLButtonElement>('[aria-controls="registration-password"]')!;
    const confirmationToggle = root.querySelector<HTMLButtonElement>('[aria-controls="registration-confirm-password"]')!;

    expect(password.type).toBe('password');
    expect(confirmation.type).toBe('password');

    passwordToggle.click();
    registration.detectChanges();
    expect(password.type).toBe('text');
    expect(confirmation.type).toBe('password');

    confirmationToggle.click();
    passwordToggle.click();
    registration.detectChanges();
    expect(password.type).toBe('password');
    expect(confirmation.type).toBe('text');
    expect(register).not.toHaveBeenCalled();
  });
  it('keeps login disabled until the request ends and prevents a duplicate submit', () => {
    const response = new Subject<loginUser[]>();
    api.login.and.returnValue(response);
    component.loginForm.setValue({ dni: '98000000', password: 'clave-demo' });

    component.login();
    component.login();
    fixture.detectChanges();

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button[type="submit"]');
    expect(button.disabled).toBeTrue();
    expect(api.login).toHaveBeenCalledOnceWith({ dni: '98000000', contra: 'clave-demo', tipoUsuario: 'Paciente' });

    response.error(new HttpErrorResponse({ status: 503 }));
    fixture.detectChanges();
    expect(button.disabled).toBeFalse();
    expect(component.loginError).toContain('Intentá de nuevo');
  });

  it('distinguishes invalid credentials from a service error', () => {
    api.login.and.returnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
    component.loginForm.setValue({ dni: '98000000', password: 'clave-demo' });

    component.login();

    expect(component.loginError).toBe('El DNI o la contraseña son incorrectos.');
    expect(component.isLoading).toBeFalse();
  });

  it('validates the recovery email and confirms the request in the form', () => {
    api.forgotPassword.and.returnValue(of({}));
    component.recoveryForm.controls.email.setValue('invalido');
    component.recoverPassword();
    expect(api.forgotPassword).not.toHaveBeenCalled();

    component.recoveryForm.controls.email.setValue(' demo@example.com ');
    component.recoverPassword();
    fixture.detectChanges();

    expect(api.forgotPassword).toHaveBeenCalledOnceWith('demo@example.com');
    expect(fixture.nativeElement.querySelector('.recovery [role="status"]').textContent).toContain('Revisá tu correo');
  });
});
