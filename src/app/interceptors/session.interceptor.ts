import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { NotificacionService } from '../servicio/notificacion.service';

const rutasSinSesion = new Set([
  '/login',
  '/insertar',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/logout'
]);

export const sessionInterceptor: HttpInterceptorFn = (request, next) => {
  if (typeof sessionStorage === 'undefined') return next(request);

  const api = new URL(environment.apiUrl || location.origin, location.origin);
  const url = new URL(request.url, location.origin);
  const basePath = api.pathname.replace(/\/$/, '');
  if (url.origin !== api.origin || !url.pathname.startsWith(basePath + '/')) {
    return next(request);
  }

  const stored = sessionStorage.getItem('user');
  if (!stored) return next(request);

  let session: { sessionToken?: string; tipoUsuario?: string } | null;
  try {
    session = JSON.parse(stored);
  } catch {
    sessionStorage.removeItem('user');
    return next(request);
  }
  if (!session?.sessionToken) return next(request);

  const autenticada = request.clone({
    setHeaders: { Authorization: 'Bearer ' + session.sessionToken }
  });
  if (rutasSinSesion.has(url.pathname.slice(basePath.length))) {
    return next(autenticada);
  }

  const router = inject(Router);
  const notificacion = inject(NotificacionService);
  const ingreso = ['medico', 'administrativo'].includes(session.tipoUsuario ?? '') ? '/staff' : '/login';

  return next(autenticada).pipe(tap({
    error: (error: HttpErrorResponse) => {
      if (error.status !== 401 || sessionStorage.getItem('user') !== stored) return;

      sessionStorage.removeItem('user');
      void router.navigateByUrl(ingreso, { replaceUrl: true }).then(() => {
        if (!sessionStorage.getItem('user')) {
          notificacion.mostrarError('Tu sesión venció. Volvé a ingresar para continuar.');
        }
      });
    }
  }));
};
