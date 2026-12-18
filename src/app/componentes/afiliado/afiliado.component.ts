import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { ConsultasBackServiceService } from '../../servicio/consultas-back-service.service';
import { Medico } from '../../entidades/Medico';
import { EspecialidadPipe } from '../../pipes/especialidad.pipe';
import { FormsModule } from '@angular/forms';
import { Disponibilidad } from '../../entidades/Disponibilidad';
import { Router } from '@angular/router';
import { Turno } from '../../entidades/Turno';
import { NotificacionService } from '../../servicio/notificacion.service';

type TurnoParaReprogramar = Pick<Turno, 'estado' | 'fecha' | 'hora' | 'especialidad'> & {
  idTurno: number;
  idMedico: number;
};

@Component({
  selector: 'app-afiliado',
  standalone: true,
  imports: [CommonModule, FormsModule, EspecialidadPipe],
  templateUrl: './afiliado.component.html',
  styleUrl: './afiliado.component.css'
})
export class AfiliadoComponent {
  readonly versionPublicada = ['clinica-salud-tesis.web.app', 'clinica-salud-tesis.firebaseapp.com']
    .includes(location.hostname);
  inputValue: string = '';
  especialidades!: string[];
  especialidadesVisible: boolean = false;
  especialidadSeleccionada: string | null = null;
  disponibilidad: Disponibilidad | null = null;
  medicosDisponibles: Medico[] = [];
  opcionesDisponibilidad: { horario: Disponibilidad; nombre: string }[] = [];
  cargandoDisponibilidad = false;
  cargandoHorarios = false;
  guardandoTurno = false;
  turnoAReprogramar: TurnoParaReprogramar | null = null;
  horariosReprogramacion: Disponibilidad[] = [];
  mensajeReprogramacion = '';
  private consultaHorarios = 0;
  comprobanteEnviado = true;
  comprobantePendiente = false;
  selectedDate: string | null = null;
  selectedHour: string | null = null; 
  availableHours: string[] = []; 
  minDate!: string;
  maxDate!: string;
  nombrePaciente: string | null = '';
  mostrarMensajeExito: boolean = false; 
  mostrarHistorial: boolean = false; 
  historialTurnos: any[] = []; 
  turnosPropios: boolean = false;
  mensajeCalificacionVisible:boolean = false;
  calificaciones: number[] = Array.from({ length: 10 }, (_, i) => i + 1);
  turnoSeleccionado: any; 
  calificacionSeleccionada: number | null = null;
  mensajeGraciasVisible: boolean = false;
  isLoading: boolean = false;
  isLoadingAux: boolean = false;
  isHasHistory: boolean = true;
  isHasTurno: boolean = true;
  hasAvailableHours: boolean = true;
  calificado : boolean = false;

  ngOnInit() {
    const afiliadoData = sessionStorage.getItem('user');
    if (afiliadoData) {
      const pacienteObj = JSON.parse(afiliadoData); // Parsear el JSON
      this.nombrePaciente = pacienteObj.nombre || 'Afiliado'; // Asignar el nombre o usar 'Afiliado' como fallback
    }
  }

  constructor(private consultaBackApi: ConsultasBackServiceService,private router: Router, private notifService: NotificacionService) { 
    const today = new Date();
    this.minDate = this.formatDate(today); // Por ejemplo, hoy
    const futureDate = new Date(today.setMonth(today.getMonth() + 2)); // Dentro de 2 meses
    this.maxDate = this.formatDate(futureDate);
  }

  // Formatear la fecha como yyyy-mm-dd para usar en min y max
  formatDate(date: Date): string {
    return date.toLocaleDateString('sv-SE', this.versionPublicada
      ? { timeZone: 'America/Argentina/Buenos_Aires' }
      : undefined);
  }

  mostrarEspecialidades() {
    this.minDate = this.formatDate(new Date());
    this.cerrarReprogramacion();
    console.log("this 1")
    this.clearVariablesPaciente();
    this.especialidadesVisible = true;
    this.mostrarMensajeExito = false;
    this.mostrarHistorial = false;
    this.turnosPropios = false;
    console.log("this2")
    this.getMedicos();
  }

  getMedicos() {
    this.consultaBackApi.getMedicos().subscribe({
      next: (medicos: Medico[]) => {
        this.medicosDisponibles = medicos.filter(medico => medico.habilitacion);
        this.especialidades = [...new Set(this.medicosDisponibles.map(medico => medico.especialidad))];
      },
      error: () => this.notifService.mostrarError('No se pudieron cargar las especialidades.')
    });
  }

  handleSelect(especialidad: string) {
    this.inputValue = especialidad;
    this.especialidadSeleccionada = especialidad;
    this.opcionesDisponibilidad = [];
    this.disponibilidad = null;
    this.selectedDate = null;
    this.cargandoDisponibilidad = true;
    this.onDateSelect();
    this.consultaBackApi.getAvailability(especialidad).subscribe({
      next: horarios => {
        if (this.especialidadSeleccionada !== especialidad) return;
        this.opcionesDisponibilidad = horarios.flatMap(horario => {
          const medico = this.medicosDisponibles.find(item => item.id === horario.id_medico);
          return medico ? [{ horario, nombre: [medico.nombre, medico.apellido].join(' ') }] : [];
        });
        this.cargandoDisponibilidad = false;
      },
      error: () => {
        if (this.especialidadSeleccionada !== especialidad) return;
        this.cargandoDisponibilidad = false;
        this.notifService.mostrarError('No se pudo cargar la disponibilidad.');
      }
    });
  }

  onDateSelect() {
    const consulta = ++this.consultaHorarios;
    this.selectedHour = null;
    this.availableHours = [];
    this.hasAvailableHours = false;
    this.cargandoHorarios = false;
    const fecha = this.selectedDate;
    if (!fecha || fecha < this.minDate || fecha > this.maxDate) return;
    const dia = ['do', 'lu', 'ma', 'mi', 'ju', 'vi', 'sa'][new Date(fecha + 'T12:00:00').getDay()];
    const horarios = this.turnoAReprogramar ? this.horariosReprogramacion :
      (this.disponibilidad ? [this.disponibilidad] : []);
    const franjas = horarios.filter(horario =>
      String(horario.dias).split(',').some(valor => valor.trim().toLowerCase() === dia)
    );
    const soloFuturos = this.versionPublicada || !!this.turnoAReprogramar;
    const horaVigente = (hora: string) => !soloFuturos || this.instanteDelTurno(fecha, hora) > Date.now();
    const candidatas = [...new Set(franjas.flatMap(franja => this.generarHorasDisponibles(franja.desde, franja.hasta)))]
      .filter(horaVigente).sort();
    if (!candidatas.length) return;

    this.cargandoHorarios = true;
    this.consultaBackApi.getHour(franjas[0].id_medico, fecha).subscribe({
      next: turnos => {
        if (consulta !== this.consultaHorarios) return;
        const ocupados = new Set(turnos.map(turno => turno.hora.padStart(5, '0')));
        this.availableHours = candidatas.filter(hora => !ocupados.has(hora) && horaVigente(hora));
        this.hasAvailableHours = this.availableHours.length > 0;
        this.cargandoHorarios = false;
      },
      error: () => {
        if (consulta !== this.consultaHorarios) return;
        this.cargandoHorarios = false;
        this.notifService.mostrarError('No se pudieron cargar los horarios.');
      }
    });
  }

  generarHorasDisponibles(desde: string, hasta: string): string[] {
    const [horaInicio, minutoInicio] = desde.split(':').map(Number);
    const [horaFin, minutoFin] = hasta.split(':').map(Number);
    const horas: string[] = [];
    for (let minutos = horaInicio * 60 + minutoInicio; minutos <= horaFin * 60 + minutoFin; minutos += 60) {
      horas.push(String(Math.floor(minutos / 60)).padStart(2, '0') + ':' + String(minutos % 60).padStart(2, '0'));
    }
    return horas;
  }

  confirmarTurno(hour: string) {
    if (this.turnoAReprogramar) {
      this.confirmarReprogramacion(hour);
      return;
    }
    if (this.versionPublicada && this.selectedDate && this.instanteDelTurno(this.selectedDate, hour) <= Date.now()) {
      this.notifService.mostrarError('Ese horario ya pasó. Elegí otro.');
      this.onDateSelect();
      return;
    }
    console.log("Incio funcion confirmar turno");
    this.selectedHour = hour;
    if (this.selectedDate && this.selectedHour) {
      console.log("Hora seleccionada:", hour)
      const isConfirmed = confirm(`¿Confirmás el turno para ${this.selectedDate} a las ${this.selectedHour}?`);
      if (isConfirmed) {
        this.confirmarYGuardarTurno();
      }
    }
  }

  confirmarYGuardarTurno() {
    // Lógica para guardar el turno con la fecha y hora seleccionadas
    console.log(`Turno confirmado para ${this.especialidadSeleccionada} el ${this.selectedDate} a las ${this.selectedHour}`);

    // Obtener datos del sessionStorage
    const myData: string | null = sessionStorage.getItem('user'); 
    if (myData) {
        try {
          const user = JSON.parse(myData);
          const pacienteId = user.id; 
          if (!this.disponibilidad || this.guardandoTurno) return;
          const medicoId = this.disponibilidad.id_medico;  
          // Preparar el objeto del turno
          const turno = {
            id_paciente: pacienteId, // ID del paciente
            id_medico: medicoId, 
            especialidad: this.especialidadSeleccionada,
            fecha: this.selectedDate,
            hora: this.selectedHour
          };
          console.log("Turno a guardar: ", turno);
          this.guardandoTurno = true;
          this.consultaBackApi.guardarTurno(turno, this.versionPublicada).subscribe({
            next: response => {
              this.guardandoTurno = false;
              this.comprobanteEnviado = response.comprobanteEnviado !== false;
              this.comprobantePendiente = response.comprobantePendiente === true;
              this.especialidadesVisible = false;
              this.mostrarMensajeExito = true;
              this.notifService.mostrarExito('Turno guardado con éxito.');
            },
            error: error => {
              this.guardandoTurno = false;
              this.notifService.mostrarError(error.error?.mensaje || 'No se pudo guardar el turno.');
              if (error.status === 409) this.onDateSelect();
            }
          });
        } catch (error) {
            console.error('Error al parsear el JSON:', error);
        }
        
    } else {
        console.log('No hay datos de usuario en el sessionStorage.');
    }
}

   // Método que se llama al hacer clic en un botón de hora
   selectHour(hour: string) {
    this.selectedHour = hour;
    console.log("Hora seleccionada:", this.selectedHour);
  }

  regresar() {
    this.mostrarMensajeExito = false; 
    this.especialidadesVisible = false; 
    this.clearVariablesPaciente();
  }

  clearVariablesPaciente(){
    this.selectedDate = null; 
    this.selectedHour = null;  
    this.especialidadSeleccionada = null;
    this.availableHours = []; 
    this.inputValue = ''; 
    this.especialidadesVisible = false;
  }

  //historial
  mostrarHistorialTurnos() {
    this.cerrarReprogramacion();
    this.turnosPropios = false;
    this.mostrarHistorial = true;
    this.especialidadesVisible = false; 
    this.isLoading = true;
    const myData: string | null = sessionStorage.getItem('user'); 
    console.log(myData);

    if (myData) {
      try {
          
          const user = JSON.parse(myData);
          const pacienteId = user.id;

          this.consultaBackApi.getHistorialTurnos(pacienteId,1).subscribe((response) => {
            if (response.length == 0) {
              this.isHasHistory = false;
            } else {
              this.isHasHistory = true;
            }
            
            this.historialTurnos = response;
            this.isLoading = false;

            }, (error) => {
                console.error("Error al obtener el historial de turnos:", error);
                this.isHasHistory = false;
                this.isLoading = false;
            });

        } catch (error) {
          console.error('Error al parsear el JSON:', error);
          this.isLoading = false;
      }
    }
  
}

  mostrarMensajeCalificacion(turno: any) {
    this.turnoSeleccionado = turno; 
    this.calificacionSeleccionada = null; 
    this.mensajeCalificacionVisible = true;

    if(this.calificado) {
      turno.calificacion = "CALIFICADO"
    }
  }
  ocultarMensajeCalificacion() {
    this.mensajeCalificacionVisible = false; 
    this.turnoSeleccionado = null; 
    this.calificacionSeleccionada = null;
  }

  seleccionarCalificacion(calificacion: number) {
    this.calificacionSeleccionada = calificacion; 
    console.log("Calificación seleccionada:", this.calificacionSeleccionada);
}

  enviarCalificacion() {

    const calificacion = this.calificacionSeleccionada;
    const id = this.turnoSeleccionado.idTurno;
    console.log(" turno seleccionado  ", this.turnoSeleccionado);
    console.log(" calificacion seleccionado  ", this.calificacionSeleccionada);

    if(calificacion && id){

      const turnoSearch = {
        calificacion,
        id
      }
    
     this.consultaBackApi.sendCalification(turnoSearch).subscribe((response) => {
      console.log("calificacion guardada:", response);

    }, (error) => {
        console.error("Error al guardar calificacion:", error);
    }); 
  }
     this.mensajeGraciasVisible = true; // Mostrar el mensaje de agradecimiento

     // Opcional: Ocultar el mensaje de calificación después de enviar
     this.mensajeCalificacionVisible = false;
    
     // Puedes ocultar el mensaje de agradecimiento después de un tiempo
     setTimeout(() => {
         this.mensajeGraciasVisible = false; // Ocultar después de 3 segundos
     }, 3000);
  }

  misTurnos(){
    this.cerrarReprogramacion();
    this.mostrarHistorial = false;
    this.especialidadesVisible = false; 
    this.turnosPropios = true;
    this.isLoadingAux = true;

    const myData: string | null = sessionStorage.getItem('user'); 
    console.log(myData);

    if (myData) {
      try {        
          const user = JSON.parse(myData);
          const pacienteId = user.id;

          this.consultaBackApi.getHistorialTurnos(pacienteId,2).subscribe((response) => {

            if (response.length == 0) {
              this.isHasTurno = false;
            } else {
              this.isHasTurno = true;
            }

            console.log("turnos lala : ",response)
            this.historialTurnos = response;
            this.isLoadingAux = false; 
              }, (error) => {
                  console.error("Error al obtener el historial de turnos:", error);
                  this.isLoadingAux = false;
                  this.isHasTurno = false;
            });

        } catch (error) {
          console.error('Error al parsear el JSON:', error);
          this.isLoadingAux = false;
      }
    }
  }
  generarGraficoCalificaciones() {
    console.log('Generar gráfico de calificaciones');
    this.router.navigate(['/calificaciones']);
}

ngAfterViewInit() {
  setTimeout(() => {
      const perfilElement = document.querySelector('.perfil');
      perfilElement?.classList.add('visible');
  }, 100); 
}

  permiteReprogramar(turno: TurnoParaReprogramar): boolean {
    return ['PENDIENTE', 'CONFIRMADO'].includes(turno.estado?.toUpperCase()) &&
      this.instanteDelTurno(turno.fecha, turno.hora) - Date.now() >= 48 * 60 * 60 * 1000;
  }

  private instanteDelTurno(fecha: string, hora: string): number {
    return Date.parse(fecha + 'T' + hora.padStart(5, '0') + '-03:00');
  }

  iniciarReprogramacion(turno: TurnoParaReprogramar) {
    if (this.guardandoTurno || !this.permiteReprogramar(turno)) return;
    this.cerrarReprogramacion();
    const original = { ...turno };
    this.turnoAReprogramar = original;
    this.cargandoDisponibilidad = true;
    this.consultaBackApi.getAvailability(turno.especialidad).subscribe({
      next: horarios => {
        if (this.turnoAReprogramar !== original) return;
        this.horariosReprogramacion = horarios.filter(horario => horario.id_medico === turno.idMedico);
        this.cargandoDisponibilidad = false;
      },
      error: () => {
        if (this.turnoAReprogramar !== original) return;
        this.cargandoDisponibilidad = false;
        this.mensajeReprogramacion = 'No pudimos consultar los horarios. Volvé a abrir la reprogramación para reintentar.';
      }
    });
  }

  cerrarReprogramacion() {
    if (!this.turnoAReprogramar) return;
    this.turnoAReprogramar = null;
    this.horariosReprogramacion = [];
    this.mensajeReprogramacion = '';
    this.cargandoDisponibilidad = false;
    this.selectedDate = null;
    this.onDateSelect();
  }

  private confirmarReprogramacion(hora: string) {
    const turno = this.turnoAReprogramar;
    const fecha = this.selectedDate;
    if (!turno || !fecha || this.guardandoTurno || !this.availableHours.includes(hora)) return;
    if (!confirm('¿Reprogramar el turno para el ' + fecha + ' a las ' + hora + '?')) return;

    this.guardandoTurno = true;
    this.mensajeReprogramacion = 'Guardando el nuevo horario…';
    this.consultaBackApi.reprogramarTurno(turno.idTurno, {
      fechaActual: turno.fecha,
      horaActual: turno.hora,
      fecha,
      hora
    }).subscribe({
      next: actualizado => {
        this.guardandoTurno = false;
        this.historialTurnos = this.historialTurnos.map(item =>
          item.idTurno === turno.idTurno ? { ...item, ...actualizado } : item
        );
        this.cerrarReprogramacion();
        this.notifService.mostrarExito('Turno reprogramado.');
        if (actualizado.comprobanteEnviado === false) {
          this.notifService.mostrarError('El nuevo horario quedó guardado. No se pudo enviar el comprobante por correo.');
        }
      },
      error: error => {
        this.guardandoTurno = false;
        this.mensajeReprogramacion = error.error?.mensaje || 'No se pudo confirmar el cambio. Revisá Turnos en progreso antes de reintentar.';
        if (error.status === 409) this.onDateSelect();
      }
    });
  }

cancelarTurno(turno: any) {
  if (confirm('¿Seguro que querés cancelar este turno?')) {
    this.consultaBackApi.cancelarTurno(turno.idTurno).subscribe({
      next: () => {
        turno.estado = 'CANCELADO';
        this.notifService.mostrarExito('Turno cancelado.');
      },
      error: error => this.notifService.mostrarError(error.error?.mensaje || 'No se pudo cancelar el turno.')
    });
  }
}

esClickeable(turno: any): boolean {
  return turno.estado?.trim().toLowerCase() === 'finalizado'
      && turno.calificacion?.trim().toLowerCase() === 'pendiente';
}

}



