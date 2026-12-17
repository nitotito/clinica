import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
//import { SourceTextModule } from 'vm';
import { ConsultasBackServiceService } from '../../servicio/consultas-back-service.service';
import { Usuario } from '../../entidades/Usuario';
import { RouterModule ,Router } from '@angular/router';
import { loginUser } from '../../entidades/loginUser';
import { NotificacionService } from '../../servicio/notificacion.service'; 

import { PasswordFieldComponent } from '../password-field/password-field.component';

@Component({
  selector: 'app-registro',
  standalone: true,
  imports: [PasswordFieldComponent, FormsModule, CommonModule,RouterModule],
  templateUrl: './registro.component.html',
  styleUrl: './registro.component.css'
})
export class RegistroComponent {
  dniTitularValido: boolean | null = null;
  tieneTitular: boolean = false;
  dniTitular: string = "";
  public confirmacontra: String = '';
  public confirmaemail: String = '';
  public validar: String = "";
  public respo: any = "";
  public usuario: Usuario = {
    id: null,
    tipoUsuario: 'Paciente',
    email: '',
    dni: null,
    nombre: '',
    apellido: '',
    telefono: null,
    contra: '',
    especialidad: '',
    credencial: '',
    matricula: '',
    avatar: '',
    dniTitular: 0,
    parentesco: ''
  }

  // constructor
  constructor(private consultaBackApi: ConsultasBackServiceService, private root: Router, private notifService: NotificacionService) {  // INSTANCIO MI CLASE DE BACK PARA TODOS LOS OOPERADORES

  }

  /* 
   Funcion que registra los distintos tipos de usuario
  */
  public registraUsuario() {

    var campos = this.validarCampos();

    console.log("valor de campos : " + campos);
    console.log("valor de validador : " + this.validar);
    console.log("valor de campo : " + campos);

    if (campos == true) {
      console.log("Tipo de usuario : " + this.usuario.tipoUsuario);
      this.usuario.dniTitular = this.tieneTitular ? Number(this.dniTitular) : 0;
      const { dni, contra } = this.usuario;

      console.log("registrando paciente");
      this.consultaBackApi.registrar(this.usuario).subscribe({
      next: (response: any) => {
        if (response.mensaje === 'ok') {
          this.notifService.mostrarExito('Registro exitoso ✅');
          this.iniciarSesionComoPaciente(dni, contra);
        }
      },
      error: (err) => {
        console.error("Error en registro:", err);
        if (err.error?.mensaje) {
          this.notifService.mostrarError(err.error.mensaje); // 👈 debería mostrar toast
        } else {
          this.notifService.mostrarError('Ocurrió un error inesperado ❌');
        }
      }
    });

    } else if (this.validar != "admin") {
      console.log("campos no validos");
    } else {
      console.log("Esta intentando ingresar como admin");
    }
  }

  private iniciarSesionComoPaciente(dni: Usuario['dni'], contra: Usuario['contra']): void {
    const tipoUsuario = 'Paciente';
    this.consultaBackApi.login({ dni, contra, tipoUsuario }).subscribe({
      next: usuarios => {
        const paciente = usuarios?.[0];
        if (!paciente?.id || !paciente.sessionToken) {
          this.volverAlIngresoTrasRegistro();
          return;
        }

        sessionStorage.setItem('user', JSON.stringify({
          id: paciente.id,
          dni: paciente.dni,
          nombre: paciente.nombre,
          tipoUsuario,
          sessionToken: paciente.sessionToken
        }));
        void this.root.navigateByUrl('/afiliado');
      },
      error: () => this.volverAlIngresoTrasRegistro()
    });
  }

  private volverAlIngresoTrasRegistro(): void {
    sessionStorage.removeItem('user');
    this.notifService.mostrarError('La cuenta se creó. Ingresá con tu DNI y contraseña.');
    void this.root.navigateByUrl('/login');
  }

  /* 
   Funcion para validar campos
  */
  public validarCampos() {
    if (this.validar == "admin") {
      console.log("validado retorna false");
      return false;
    }
    console.log("primer ingreso no valida : " + this.validar);
    let admin = this.validarIngresoAdmin();
    if (admin == true) {
      this.validar = "admin";
      return false;
    }
    if (!this.usuario.nombre.trim() || !this.usuario.apellido.trim() || !this.usuario.dni ||
        !String(this.usuario.telefono ?? '').trim()) {
      this.validar = "vacio";
      return false;
    } else {
      this.validar = "lleno";
    }
    if (String(this.usuario.dni).length != 8) {
      this.validar = "falta";
      return false;
    } else {
      this.validar = "lleno";
    }
    if (this.usuario.dni.toString().length !== 8 ) {
      this.notifService.mostrarError('El dni tiene que tener 8 caracteres.');
      console.log('El dni debe tener al menos 8 caracteres');
      return;
    }
    if (this.usuario.contra == "" || this.usuario.email == "") {
      this.validar = "vacio";
      return false;
    } else {
      this.validar = "lleno";
    }
    if (!this.usuario.contra) {
      this.notifService.mostrarError('La contraseña es obligatoria.');
      return;
    }
    if (this.usuario.contra.toString().length < 8 ) {
      this.notifService.mostrarError('La contraseña tiene que tener un minimo de 8 caracteres');
      console.log('La contraseña tiene que tener un minimo de 8 caracteres');
      return;
    }
    const password = this.usuario.contra.trim();
    const regexEspecial = new RegExp('[!@#$%^&*(),.?":{}|<>]');
    if (!regexEspecial.test(password)) {
      this.notifService.mostrarError('La contraseña debe contener al menos un carácter especial.');
       return;
    }
    if (this.usuario.contra != this.confirmacontra) {
      console.error("Por favor verifique los datos ingresados");
      this.validar = "contr";
      return false;
    } else {
      this.validar == "lleno";
    }
    if (this.usuario.email != this.confirmaemail) {
      console.error("Por favor verifique los datos ingresados");
      this.validar = "email";
      return false;
    } else {
      this.validar = "lleno";
    }
    if (this.tieneTitular && !this.usuario.parentesco) {
      this.validar = "vacio";
      return false;
    }
    if (this.tieneTitular && this.dniTitularValido !== true) {
      this.notifService.mostrarError('Verificá el DNI del titular para continuar.');
      return false;
    }
    console.log("Todos los campos estan ok");
    return true;

  }

  public validarIngresoAdmin() {
    if (this.usuario.nombre == "admin" && this.usuario.apellido == "admin" && this.usuario.contra == "admin") {
      console.warn("ingreso admin");
      window.alert("Primer registro Admin");
      return true;
    } else {
      return false;
    }
  }

  /* 
  funcion que valida los distintos tipos de respuesta de la api
  */

  private respuestaApi(response: any) {

    switch (response) {
      case 400:
        console.error("Usuario existente");
        window.alert('Usuario existente');
        break;
      case 500:
        console.error("Error en bd");
        window.alert('Error. Reintente');
        break;
      case 300:
        console.error("Administradir unico ya ingresado");
        window.alert('Administrador ya ingresado.');
        this.root.navigateByUrl("/error");
        break;
      case "okadmin":
        console.log("Registro exitoso de admin");
        this.root.navigateByUrl("/");
        sessionStorage.setItem('user', JSON.stringify(this.usuario));
        break;
      case "okmedico":
        console.log("Registro exitoso de medico");
        this.root.navigateByUrl("/medico");
        sessionStorage.setItem('user', JSON.stringify(this.usuario));
        break;
    }
  }

  public registraAdmin() {
    console.log(String(this.usuario));
    console.log("Registrando Admin");
    this.consultaBackApi.registrarAdmin(this.usuario).subscribe(response => {
      console.log("respuesta : " + String(response));
      this.respuestaApi(response);
    });
  }

  ngAfterViewInit() {
    setTimeout(() => {
      const perfilElement = document.querySelector('.perfil');
      perfilElement?.classList.add('visible');
    }, 100); // Espera 100ms para asegurar que el elemento esté en el DOM
  }

  verificarTitular() {
    const dniTitular = this.dniTitular;
    if (/^\d{8}$/.test(dniTitular)) {
      this.consultaBackApi.existeTitular(Number(dniTitular)).subscribe({
        next: (existe) => {
          if (this.dniTitular === dniTitular) this.dniTitularValido = existe;
        },
        error: (err) => {
          console.error('Error al verificar titular', err);
          if (this.dniTitular === dniTitular) this.dniTitularValido = false;
        }
      });
    } else {
      this.dniTitularValido = false;
    }
  }

}
