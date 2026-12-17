import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { ConsultasBackServiceService } from '../../servicio/consultas-back-service.service';
import { MedicoComponent } from './medico.component';

describe('Historial del médico', () => {
  let fixture: ComponentFixture<MedicoComponent>;
  let api: jasmine.SpyObj<ConsultasBackServiceService>;
  let usuarioAnterior: string | null;

  beforeEach(async () => {
    usuarioAnterior = sessionStorage.getItem('user');
    sessionStorage.setItem('user', JSON.stringify({ id: 1, nombre: 'Médico Demo', tipoUsuario: 'medico' }));
    api = jasmine.createSpyObj('ConsultasBackServiceService', ['getHistorialTurnosMed']);

    await TestBed.configureTestingModule({
      imports: [MedicoComponent],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        { provide: ConsultasBackServiceService, useValue: api }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(MedicoComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    if (usuarioAnterior === null) {
      sessionStorage.removeItem('user');
    } else {
      sessionStorage.setItem('user', usuarioAnterior);
    }
  });

  it('muestra la carga y luego el historial devuelto', () => {
    const response = new Subject<any[]>();
    api.getHistorialTurnosMed.and.returnValue(response);
    fixture.componentInstance.mostrarHistorialTurnosMed();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Cargando historial');

    response.next([{ idTurno: 1, fecha: '2026-12-11', hora: '10:30', estado: 'FINALIZADO' }]);
    response.complete();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.historial-table').textContent).toContain('FINALIZADO');
    expect(fixture.nativeElement.textContent).not.toContain('Cargando historial');
  });

  it('explica cuándo la cuenta todavía no tiene turnos', () => {
    api.getHistorialTurnosMed.and.returnValue(of([]));
    fixture.componentInstance.mostrarHistorialTurnosMed();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Todavía no tenés turnos');
  });

  it('permite volver a ingresar si la sesión venció', () => {
    api.getHistorialTurnosMed.and.returnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
    const navigation = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    fixture.componentInstance.mostrarHistorialTurnosMed();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('La sesión venció');

    fixture.componentInstance.volverAIngresar();
    expect(sessionStorage.getItem('user')).toBeNull();
    expect(navigation).toHaveBeenCalledWith('/staff');
  });

  it('distingue un error de carga de un historial vacío y permite reintentar', () => {
    api.getHistorialTurnosMed.and.returnValues(throwError(() => new HttpErrorResponse({ status: 503 })), of([]));
    fixture.componentInstance.mostrarHistorialTurnosMed();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('No se pudo cargar');
    expect(fixture.nativeElement.textContent).not.toContain('Todavía no tenés turnos');

    fixture.componentInstance.mostrarHistorialTurnosMed();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Todavía no tenés turnos');
    expect(api.getHistorialTurnosMed).toHaveBeenCalledTimes(2);
  });
});
