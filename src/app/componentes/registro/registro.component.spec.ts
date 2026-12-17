import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { loginUser } from '../../entidades/loginUser';
import { ConsultasBackServiceService } from '../../servicio/consultas-back-service.service';
import { NotificacionService } from '../../servicio/notificacion.service';
import { RegistroComponent } from './registro.component';

describe('RegistroComponent', () => {
  let fixture: ComponentFixture<RegistroComponent>;
  let component: RegistroComponent;
  let api: jasmine.SpyObj<ConsultasBackServiceService>;
  let navigation: jasmine.Spy;
  let previousUser: string | null;

  beforeEach(async () => {
    previousUser = sessionStorage.getItem('user');
    sessionStorage.removeItem('user');
    api = jasmine.createSpyObj('ConsultasBackServiceService', ['registrar', 'login']);
    api.registrar.and.returnValue(of({ mensaje: 'ok' }));

    await TestBed.configureTestingModule({
      imports: [RegistroComponent],
      providers: [
        provideRouter([]),
        { provide: ConsultasBackServiceService, useValue: api },
        {
          provide: NotificacionService,
          useValue: jasmine.createSpyObj('NotificacionService', ['mostrarExito', 'mostrarError'])
        }
      ]
    }).compileComponents();

    navigation = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    fixture = TestBed.createComponent(RegistroComponent);
    component = fixture.componentInstance;
    component.usuario.dni = 98000090;
    component.usuario.contra = 'ClaveTemporalFicticia!9';
    spyOn(component, 'validarCampos').and.returnValue(true);
  });

  afterEach(() => {
    if (previousUser === null) {
      sessionStorage.removeItem('user');
    } else {
      sessionStorage.setItem('user', previousUser);
    }
  });

  it('espera una sesión válida antes de abrir el área del paciente', () => {
    const login = new Subject<loginUser[]>();
    api.login.and.returnValue(login);

    component.registraUsuario();

    expect(api.login).toHaveBeenCalledOnceWith({
      dni: 98000090, contra: 'ClaveTemporalFicticia!9', tipoUsuario: 'Paciente'
    });
    expect(navigation).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('user')).toBeNull();

    login.next([{
      id: 27, dni: 98000090, nombre: 'Paciente ficticio', sessionToken: 'sesion-ficticia',
      tipoUsuario: 'Paciente', contra: '', habilitacion: ''
    }]);
    login.complete();

    expect(JSON.parse(sessionStorage.getItem('user')!)).toEqual({
      id: 27, dni: 98000090, nombre: 'Paciente ficticio',
      tipoUsuario: 'Paciente', sessionToken: 'sesion-ficticia'
    });
    expect(navigation).toHaveBeenCalledWith('/afiliado');
  });

  it('envía al ingreso si el alta se completó pero el backend no devuelve una sesión', () => {
    api.login.and.returnValue(of([]));

    component.registraUsuario();

    expect(sessionStorage.getItem('user')).toBeNull();
    expect(navigation).toHaveBeenCalledWith('/login');
  });

  it('permite ingresar manualmente si falla el inicio de sesión después del alta', () => {
    api.login.and.returnValue(throwError(() => new Error('Servicio no disponible')));

    component.registraUsuario();

    expect(sessionStorage.getItem('user')).toBeNull();
    expect(navigation).toHaveBeenCalledWith('/login');
  });
});
