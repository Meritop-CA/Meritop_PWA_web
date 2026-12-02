import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { AppConfigService } from '../../core/app-config.service';
import { CURRENT_BRAND, brandForHost } from '../../core/brand';
import { ApiError, EstatusCodigo, RegistroEstatus } from '../../core/registro.models';
import { RegistroService } from '../../core/registro.service';
import { PdfLoaderService } from '../../shared/terms-modal/pdf-loader.service';
import { CedulaComponent } from './cedula.component';

describe('CedulaComponent terms flow', () => {
  const neovaloresPdf = 'https://example.com/Condiciones_Generales_Neo_Valores.pdf';

  function statusWith(estatusCodigo: EstatusCodigo): RegistroEstatus {
    return { cedula: '12345678', estatusCodigo } as RegistroEstatus;
  }

  async function setup(hostname: string, consultaResult: Observable<RegistroEstatus> = of(statusWith('PENDIENTE_REGISTRO'))) {
    const servicioSpy = jasmine.createSpyObj<RegistroService>('RegistroService', ['limpiar', 'consultar'], {
      actual: signal<RegistroEstatus | null>(null)
    });
    servicioSpy.consultar.and.returnValue(consultaResult);

    const routerSpy = jasmine.createSpyObj<Router>('Router', ['navigate']);
    const pdfLoaderSpy = jasmine.createSpyObj<PdfLoaderService>('PdfLoaderService', ['renderIntoContainer']);
    pdfLoaderSpy.renderIntoContainer.and.resolveTo({ pageCount: 1 });

    const appConfig = new AppConfigService();
    appConfig.setConfig({
      termsByDomain: {
        'neovaloresform.meritop.com': neovaloresPdf
      }
    });
    spyOn(appConfig, 'termsPdfUrlForCurrentHost').and.callFake(() => appConfig.termsPdfUrlForHost(hostname));

    await TestBed.configureTestingModule({
      imports: [CedulaComponent],
      providers: [
        { provide: CURRENT_BRAND, useValue: brandForHost(hostname) },
        { provide: AppConfigService, useValue: appConfig },
        { provide: RegistroService, useValue: servicioSpy },
        { provide: Router, useValue: routerSpy },
        { provide: PdfLoaderService, useValue: pdfLoaderSpy }
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(CedulaComponent);
    fixture.detectChanges();

    return { fixture, component: fixture.componentInstance, servicioSpy, routerSpy };
  }

  it('validates cedula in DB first, then opens terms modal for PENDIENTE_REGISTRO on Neovalores, and navigates after acceptance', async () => {
    const estatus = statusWith('PENDIENTE_REGISTRO');
    const { fixture, component, servicioSpy, routerSpy } = await setup('neovaloresform.meritop.com', of(estatus));

    component.form.setValue({ nacionalidad: 'V', cedula: '12345678' });
    component.validar();
    fixture.detectChanges();

    expect(servicioSpy.consultar).toHaveBeenCalledOnceWith('V', '12345678');
    expect(component.mostrarTerminos()).toBeTrue();
    expect(fixture.nativeElement.querySelector('app-terms-modal')).not.toBeNull();
    expect(servicioSpy.actual()).toBeNull();
    expect(routerSpy.navigate).not.toHaveBeenCalled();

    component.aceptarTerminos();
    fixture.detectChanges();

    expect(component.mostrarTerminos()).toBeFalse();
    expect(servicioSpy.actual()).toBe(estatus);
    expect(routerSpy.navigate).toHaveBeenCalledOnceWith(['/registro']);
  });

  it('closes the modal without navigating when terms are cancelled on Neovalores', async () => {
    const { fixture, component, servicioSpy, routerSpy } = await setup('neovaloresform.meritop.com');

    component.form.setValue({ nacionalidad: 'V', cedula: '12345678' });
    component.validar();
    fixture.detectChanges();

    component.cancelarTerminos();
    fixture.detectChanges();

    expect(component.mostrarTerminos()).toBeFalse();
    expect(servicioSpy.actual()).toBeNull();
    expect(routerSpy.navigate).not.toHaveBeenCalled();
  });

  it('does not open the terms modal when DB lookup fails (cedula not pre-registered)', async () => {
    const notFound: ApiError = { codigo: '404', mensaje: 'Cédula no habilitada.' };
    const { fixture, component, routerSpy } = await setup(
      'neovaloresform.meritop.com',
      throwError(() => notFound)
    );

    component.form.setValue({ nacionalidad: 'V', cedula: '12345678' });
    component.validar();
    fixture.detectChanges();

    expect(component.mostrarTerminos()).toBeFalse();
    expect(component.error()).toBe('Cédula no habilitada.');
    expect(routerSpy.navigate).not.toHaveBeenCalled();
  });

  it('skips the terms modal on Neovalores when status is not PENDIENTE_REGISTRO', async () => {
    const estatus = statusWith('POR_CREAR');
    const { component, servicioSpy, routerSpy } = await setup('neovaloresform.meritop.com', of(estatus));

    component.form.setValue({ nacionalidad: 'V', cedula: '12345678' });
    component.validar();

    expect(component.mostrarTerminos()).toBeFalse();
    expect(servicioSpy.actual()).toBe(estatus);
    expect(routerSpy.navigate).toHaveBeenCalledOnceWith(['/registro']);
  });

  it('does not call API or open the terms modal when the cedula form is invalid', async () => {
    const { component, servicioSpy } = await setup('neovaloresform.meritop.com');

    component.form.setValue({ nacionalidad: 'V', cedula: '123' });
    component.validar();

    expect(component.mostrarTerminos()).toBeFalse();
    expect(servicioSpy.consultar).not.toHaveBeenCalled();
  });

  it('skips the terms modal and continues directly on XtraCash even for PENDIENTE_REGISTRO', async () => {
    const estatus = statusWith('PENDIENTE_REGISTRO');
    const { component, servicioSpy, routerSpy } = await setup('xtracashform.meritop.com', of(estatus));

    component.form.setValue({ nacionalidad: 'V', cedula: '12345678' });
    component.validar();

    expect(component.mostrarTerminos()).toBeFalse();
    expect(servicioSpy.consultar).toHaveBeenCalledOnceWith('V', '12345678');
    expect(servicioSpy.actual()).toBe(estatus);
    expect(routerSpy.navigate).toHaveBeenCalledOnceWith(['/registro']);
  });
});
