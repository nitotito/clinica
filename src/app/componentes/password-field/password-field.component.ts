import { Component, input, model } from '@angular/core';

@Component({
  selector: 'app-password-field',
  standalone: true,
  template: `
    <ng-content />
    <button class="password-toggle" type="button"
      [attr.aria-controls]="inputId()"
      [attr.aria-label]="(visible() ? 'Ocultar ' : 'Mostrar ') + fieldLabel()"
      [class.is-visible]="visible()" (click)="toggle()">
      <span class="eye" aria-hidden="true"></span>
    </button>
  `,
  styles: `
    :host {
      display: block;
      position: relative;
    }

    .password-toggle {
      position: absolute;
      inset-inline-end: .125rem;
      inset-block: 0;
      margin-block: auto;
      inline-size: 2.75rem;
      block-size: min(100%, 2.75rem);
      display: grid;
      place-items: center;
      border: 0;
      border-radius: 5px;
      padding: 0;
      background: transparent;
      color: #52645a;
      cursor: pointer;
    }

    .password-toggle:hover {
      color: #1f774e;
    }

    .password-toggle:focus-visible {
      outline: 2px solid #1559a9;
      outline-offset: -3px;
    }

    .eye {
      position: relative;
      display: grid;
      place-items: center;
      inline-size: .8rem;
      block-size: .8rem;
      border: 1.5px solid currentColor;
      border-radius: 72% 18%;
      transform: rotate(45deg);
    }

    .eye::before {
      content: '';
      inline-size: .28rem;
      block-size: .28rem;
      border-radius: 50%;
      background: currentColor;
    }

    .is-visible .eye::after {
      content: '';
      position: absolute;
      inline-size: 1.1rem;
      border-top: 1.5px solid currentColor;
      transform: rotate(-90deg);
    }
  `
})
export class PasswordFieldComponent {
  readonly inputId = input.required<string>();
  readonly fieldLabel = input('contraseña');
  readonly visible = model(false);

  toggle(): void {
    this.visible.update(value => !value);
  }
}
