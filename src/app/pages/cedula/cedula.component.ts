import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AppConfigService } from '../../core/app-config.service';
import { CURRENT_BRAND } from '../../core/brand';
import { RegistroService } from '../../core/registro.service';
import { ApiError, Nacionalidad, RegistroEstatus, TIPOS_DOCUMENTO } from '../../core/registro.models';
import { TermsModalComponent } from '../../shared/terms-modal/terms-modal.component';

@Component({
  selector: 'app-cedula',
  standalone: true,
  imports: [ReactiveFormsModule, TermsModalComponent],
  templateUrl: './cedula.component.html',
  styleUrl: './cedula.component.scss'
})
export class CedulaComponent {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly servicio = inject(RegistroService);
  private readonly appConfig = inject(AppConfigService);
  readonly brand = inject(CURRENT_BRAND);

  /** V, E y P: persona natural; J: persona jurídica. */
  readonly tiposDocumento = TIPOS_DOCUMENTO;

  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  private readonly estatusPendiente = signal<RegistroEstatus | null>(null);
  readonly mostrarTerminos = computed(() => this.estatusPendiente() !== null);
  readonly termsPdfUrl = this.appConfig.termsPdfUrlForCurrentHost();

  readonly form = this.fb.nonNullable.group({
    nacionalidad: this.fb.nonNullable.control<Nacionalidad>('V', Validators.required),
    cedula: this.fb.nonNullable.control('', [Validators.required, Validators.pattern(/^\d{6,9}$/)])
  });

  constructor() {
    this.servicio.limpiar();
  }

  soloDigitos(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const limpio = input.value.replace(/\D/g, '').slice(0, 12);
    if (limpio !== input.value) {
      this.form.controls.cedula.setValue(limpio);
    }
  }

  validar(): void {
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { nacionalidad, cedula } = this.form.getRawValue();
    this.cargando.set(true);

    this.servicio.consultar(nacionalidad, cedula).subscribe({
      next: estatus => {
        this.cargando.set(false);
        if (this.termsPdfUrl && estatus.estatusCodigo === 'PENDIENTE_REGISTRO') {
          this.estatusPendiente.set(estatus);
          return;
        }
        this.continuarARegistro(estatus);
      },
      error: (e: ApiError) => {
        this.cargando.set(false);
        this.error.set(e.mensaje);
      }
    });
  }

  aceptarTerminos(): void {
    const estatus = this.estatusPendiente();
    this.estatusPendiente.set(null);
    if (estatus) {
      this.continuarARegistro(estatus);
    }
  }

  cancelarTerminos(): void {
    this.estatusPendiente.set(null);
  }

  private continuarARegistro(estatus: RegistroEstatus): void {
    this.servicio.actual.set(estatus);
    this.router.navigate(['/registro']);
  }

  get cedulaInvalida(): boolean {
    const c = this.form.controls.cedula;
    return c.touched && c.invalid;
  }
}
