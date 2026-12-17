import { Component } from '@angular/core';
import { MedicosPipe } from '../../pipes/medicos.pipe'; 
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { PasswordFieldComponent } from '../password-field/password-field.component';
import { ConsultasBackServiceService } from '../../servicio/consultas-back-service.service';
import { Medico } from '../../entidades/Medico';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { NotificacionService } from '../../servicio/notificacion.service';
import { trigger, transition, style, animate } from '@angular/animations';


@Component({
  selector: 'app-administrador',
  standalone: true,
  imports: [MedicosPipe, CommonModule, FormsModule, PasswordFieldComponent],
  templateUrl: './administrador.component.html',
  styleUrl: './administrador.component.css',
  animations: [
    trigger('fadeInOut', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateY(-10px)' }),
        animate('300ms ease-out', style({ opacity: 1, transform: 'translateY(0)' }))
      ]),
      transition(':leave', [
        animate('200ms ease-in', style({ opacity: 0, transform: 'translateY(-10px)' }))
      ])
    ])
  ]
})


export class AdministradorComponent {
  public filtro:String ="";
  public datoUsuario:any = sessionStorage.getItem('user');
  public datoU:any;
  altaPasswordVisible = false;
  guardandoPerfil = false;
  showDisponibilidadForm = false;
  showTurnosList = false;
  turno: any;
  usuario: any;
  isModalOpen = false;
  dniMedico: number | null = null;
  showHabilitar = false;
  activeSection: string | null = null;
  modalActivo: string | null = null;
  resultadoInforme: any = null;
  filtros: any = {};
  turnos: any[] = [];
  fechaActual: Date = new Date();

  medico: Medico= {
    id:null,
    email:'', 
    dni:null, 
    nombre:'',
    apellido:'',
    telefono:null,
    contra:'',
    especialidad:'',
    matricula:'',
    habilitacion:'',
    avatar: ''
  }

    nuevoUsuario: any = {
      tipoUsuario: '',
      nombre: '',
      apellido: '',
      email: '',
      dni: '',
      telefono: '',
      matricula: '',
      especialidad: '',
      contrasenia: ''
  };

  disponibilidad = {
    desde: '',
    hasta: '',
    dias: [] as string[]  // Aquí se acumularán los días seleccionados
  };

   dias = [
    { nombre: 'Lunes', value: 'lu' },
    { nombre: 'Martes', value: 'ma' },
    { nombre: 'Miércoles', value: 'mi' },
    { nombre: 'Jueves', value: 'ju' },
    { nombre: 'Viernes', value: 'vi' }
  ];

  abrirModal(tipo: string) {
    this.modalActivo = tipo;
    this.filtros = {}; // limpia datos previos
  }

  cerrarModal() {
    this.modalActivo = null;
  }

  public medicos: Medico[] = [];
  medicoSeleccionado: any = null;

  constructor(public backservice:ConsultasBackServiceService,private notifService: NotificacionService){};

      setActive(section: string) {
      this.activeSection = section;

      if (section === 'disponibilidad') {
        this.medicoSeleccionado = null;
        this.obtenerMedicos();
      }
    }

  openModal() {
    this.isModalOpen = true;
  }

  closeModal() {
    this.isModalOpen = false;
    this.dniMedico = null;
  }
  
  ngOnInit() {
    console.log("🟢 AdministradorComponent inicializado");
    this.obtenerMedicos();
    this.obtenerDato();
    this.obtenerTurnosDelDia();
  }

  toggleHabilitacion() {
    this.showHabilitar = !this.showHabilitar;
    if (this.showHabilitar && this.medicos.length === 0) {
      this.obtenerMedicos(); 
    }
  }

  obtenerTurnosDelDia() {
    const fecha = this.fechaActual.toISOString().split('T')[0]; // yyyy-mm-dd
    console.log("📅 Consultando turnos del día:", fecha);

    this.backservice.getTurnosPorFecha(fecha).subscribe({
      next: (data: any[]) => {
        this.turnos = data || [];
        console.log("✅ Turnos del día:", this.turnos);
      },
      error: (err: any) => {
        console.error("❌ Error al obtener turnos:", err);
        this.turnos = [];
        this.notifService.mostrarError('Error al cargar los turnos del día.');
      }
    });
  }

 public obtenerMedicos() {
    this.backservice.getMedicos().subscribe(
      (consultaMedico: Medico[]) => {
        this.medicos = consultaMedico;
        console.log("medicos: ",consultaMedico)
      }
    );
  }

  public buscarMedico() {
    if (!this.dniMedico) {
      alert('Debe ingresar un DNI');
      return;
    }

    this.backservice.getMedicoById(this.dniMedico).subscribe({
      next: (medico) => {
        if (medico) {
          this.medico = medico[0];
          this.medicoSeleccionado = medico[0];
          console.log("medico selecciona; ", this.medicoSeleccionado)
          this.closeModal();
          this.activeSection = 'disponibilidad';
          this.backservice.getDisponibilidadByMedicoId(medico[0].id).subscribe({
            next: (dispo) => {
              if (dispo) {
                this.disponibilidad = {
                  ...dispo,
                  dias: dispo.dias ? dispo.dias.split(",") : []
                };
              }
            },
            error: () => {
              this.notifService.mostrarError('El médico no tiene disponibilidad registrada.');
              console.log("El médico no tiene disponibilidad registrada");
              this.disponibilidad = { desde: '', hasta: '', dias: [] }; // limpio
            }
          });
        } else {
          this.notifService.mostrarError('Medico no encontrado.');
          console.log('Médico no encontrado');
        }
      },
      error: () => {
        this.notifService.mostrarError('Medico no encontrado.');
        console.log('Médico no encontrado');
      }
    });
  }

public obtenerDato() {
    this.datoU = JSON.parse(this.datoUsuario);
    console.log("datos : " + this.datoUsuario);
  }

toggleDisponibilidadForm() {
    this.showDisponibilidadForm = !this.showDisponibilidadForm;
    if (this.showDisponibilidadForm) {
      // Ocultar la lista de turnos si se muestra el formulario
      this.showTurnosList = false; 
    }
  }

  // Método para alternar la selección de los días
  toggleDia(dia: string) {
    const index = this.disponibilidad.dias.indexOf(dia);
    if (index === -1) {
      this.disponibilidad.dias.push(dia); // Añadir el día si no está seleccionado
    } else {
      this.disponibilidad.dias.splice(index, 1); // Eliminar el día si ya está seleccionado
    }
  }
 
    accion(medico: any) {
      console.log("Antes:", medico.habilitacion);

      medico.habilitacion = !medico.habilitacion;

      this.backservice.updateMedico(medico).subscribe(
        updatedMedico => {
          console.log("Medico actualizado:", updatedMedico);
        },
        error => {
          console.error("Error actualizando médico:", error);
        }
      );

      medico.color = medico.color === 'red' ? 'green' : 'red';
      medico.glow = true;
    }

public enviarDisponibilidad() {
    console.log("this.dispo: ", this.disponibilidad);
    this.backservice.guardarDisponibilidad(this.disponibilidad).subscribe({
    next: (res) => {
          if (res.status === 201) {
            console.log('✅ Disponibilidad guardada correctamente');
            this.notifService.mostrarExito('Disponibilidad guardada correctamente.');
          }
        },
        error: (err) => {
          this.notifService.mostrarError('Error al guardar disponibilidad.');
          console.error('❌ Error al guardar', err);
        }
      });

  }

public generarPDF() {  
  const data = document.getElementById('medicosTable'); // Obtener el elemento de la tabla
  //const logoUrl = 'essets/logo.jpg'; // Ruta del logo
  console.log("paso 1: ", data);
  // Cargar la imagen del logo antes de generar el PDF
  const img = new Image();
  
 console.log("kjsdkflalkjshdf",data);
  //img.src = logoUrl;

  console.log("paso 2");
  //img.onload = () => {
    //console.log("paso 2.2");
    html2canvas(data!).then(canvas => {
      console.log("paso 3");
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF();

      const imgWidth = 190; // Ancho del PDF
      const pageHeight = pdf.internal.pageSize.height; // Altura de la página
      const imgHeight = (canvas.height * imgWidth) / canvas.width; // Ajustar altura de imagen
      let heightLeft = imgHeight;

      let position = 0;
      console.log("paso 4");
      // Agregar el logo en la parte superior del PDF (x: 10, y: 10, tamaño ajustado)
      //pdf.addImage(img, 'PNG', 10, 10, 30, 30); // Cambia el tamaño y posición según tus necesidades

      // Espacio entre el logo y la tabla
      position = 40; // Espacio desde la parte superior después del logo
      console.log("paso 5");
      // Agregar la tabla al PDF después del logo
      pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      // Agregar más páginas si la tabla es más larga que una página
      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      console.log("PDF generado con logo");
      pdf.save('medicos.pdf'); // Guardar el PDF con el logo
    });

  }

  esMedicoOTecnico(): boolean {
    return this.nuevoUsuario.tipoUsuario === 'medico' || this.nuevoUsuario.tipoUsuario === 'tecnico';
  }

  guardarUsuario(formulario: NgForm) {
    if (this.guardandoPerfil) return;

    const perfil = this.nuevoUsuario;
    if (formulario.invalid || !perfil.nombre.trim() || !perfil.apellido.trim() || !perfil.email.trim()) {
      formulario.form.markAllAsTouched();
      this.notifService.mostrarError('Completá los campos marcados con un asterisco.');
      return;
    }
    if (!/^\d{8}$/.test(String(perfil.dni))) {
      this.notifService.mostrarError('El DNI debe tener 8 dígitos.');
      return;
    }
    if (perfil.contrasenia.length < 8) {
      this.notifService.mostrarError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (!/[!@#$%^&*(),.?":{}|<>]/.test(perfil.contrasenia)) {
      this.notifService.mostrarError('La contraseña debe contener al menos un carácter especial.');
      return;
    }

    const alta = perfil.tipoUsuario === 'administrativo'
      ? this.backservice.registrarAdmin(perfil)
      : this.backservice.registrarMed(perfil);

    this.guardandoPerfil = true;
    alta.subscribe({
      next: () => {
        this.guardandoPerfil = false;
        this.altaPasswordVisible = false;
        this.nuevoUsuario = {
          tipoUsuario: '', nombre: '', apellido: '', email: '', dni: '', telefono: '',
          matricula: '', especialidad: '', contrasenia: ''
        };
        formulario.resetForm(this.nuevoUsuario);
        this.notifService.mostrarExito('Usuario guardado correctamente.');
      },
      error: err => {
        this.guardandoPerfil = false;
        this.altaPasswordVisible = false;
        this.notifService.mostrarError(err.error?.mensaje || 'No se pudo guardar el perfil.');
      }
    });
  }

  generarInforme(tipo: string) {
  console.log(`Generando informe: ${tipo}`, this.filtros);
  const { fechaDesde, fechaHasta } = this.filtros;

  switch (tipo) {
    case 'turnosPorFecha':

      if (!fechaDesde || !fechaHasta) {
        this.notifService.mostrarError('Debe seleccionar fechas de inicio y fin');
        return;
      }

      // 🧩 Llamamos al back que devuelve el PDF
      this.backservice.getReporteMedico(fechaDesde, fechaHasta).subscribe({
        next: (pdfBlob: Blob) => {
          const blob = new Blob([pdfBlob], { type: 'application/pdf' });
          const url = window.URL.createObjectURL(blob);

           // Crear enlace de descarga
            const a = document.createElement('a');
            a.href = url;
            a.download = 'reporte_medicos.pdf';
            document.body.appendChild(a);
            a.click();

            // Limpiar recursos
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);

          console.log('✅ Reporte PDF generado correctamente');
          this.notifService.mostrarExito('Reporte generado con éxito.');
        },
        error: (err) => {
          console.error('❌ Error generando reporte:', err);
          this.notifService.mostrarError('Error al generar el reporte.');
        }
      });
      break;

    case 'turnosCancelados':
      if (!fechaDesde || !fechaHasta) {
        this.notifService.mostrarError('Debe seleccionar fechas de inicio y fin');
        return;
      }

      if (fechaDesde > fechaHasta) {
        this.notifService.mostrarError('La fecha desde debe ser anterior o igual a la fecha hasta.');
        return;
      }

      // El informe usa la fecha agendada del turno.
      this.backservice.getReporteTurnosCancelados(fechaDesde, fechaHasta).subscribe({
        next: (pdfBlob: Blob) => {
          const blob = new Blob([pdfBlob], { type: 'application/pdf' });
          const url = window.URL.createObjectURL(blob);

           // Crear enlace de descarga
            const a = document.createElement('a');
            a.href = url;
            a.download = 'turnos_cancelados.pdf';
            document.body.appendChild(a);
            a.click();

            // Limpiar recursos
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);

          console.log('✅ Reporte PDF generado correctamente');
          this.notifService.mostrarExito('Reporte generado con éxito.');
        },
        error: (err) => {
          console.error('❌ Error generando reporte:', err);
          this.notifService.mostrarError('Error al generar el reporte.');
        }
      });
      break;

    case 'medicosPorDia':
      console.log("dia enviado component: ",this.filtros);
      this.backservice.getReporteMedicoXDia(this.filtros).subscribe({
        next: (pdfBlob: Blob) => {
          const blob = new Blob([pdfBlob], { type: 'application/pdf' });
          const url = window.URL.createObjectURL(blob);

           // Crear enlace de descarga
            const a = document.createElement('a');
            a.href = url;
            a.download = 'reporte_medicos.pdf';
            a.click();

            window.URL.revokeObjectURL(url);

          console.log('✅ Reporte PDF generado correctamente');
          this.notifService.mostrarExito('Reporte generado con éxito.');
        },
        error: (err) => {
          console.error('❌ Error generando reporte:', err);
          this.notifService.mostrarError('Error al generar el reporte.');
        }
      })
      break;
  }

  this.cerrarModal();
}

seleccionarMedico(medico: any) {
  this.medicoSeleccionado = medico;
  console.log("👨‍⚕️ Médico seleccionado:", medico);

  this.backservice.getDisponibilidadByMedicoId(medico.id).subscribe({
    next: (dispo) => {
      if (dispo) {
        this.disponibilidad = {
          ...dispo,
          dias: dispo.dias ? dispo.dias.split(",") : []
        };
      } else {
        this.disponibilidad = { desde: '', hasta: '', dias: [] };
        this.notifService.mostrarError('El médico no tiene disponibilidad registrada.');
      }
    },
    error: () => {
      this.disponibilidad = { desde: '', hasta: '', dias: [] };
      this.notifService.mostrarError('Sin disponibilidad. Cargar primera dispo');
    }
  });
}

cancelarSeleccionMedico() {
  this.medicoSeleccionado = null;
}
}

