import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { AppConfigService } from '../../core/app-config.service';
import { CURRENT_BRAND, brandForHost } from '../../core/brand';
import { RegistroEstatus } from '../../core/registro.models';
import { RegistroService } from '../../core/registro.service';
import { PdfLoaderService } from '../../shared/terms-modal/pdf-loader.service';
import { CedulaComponent } from './cedula.component';

describe('CedulaComponent terms flow', () => {
  const mockStatus = { cedula: '12345678' } as RegistroEstatus;
  const neovaloresPdf = 'https://example.com/Condiciones_Generales_Neo_Valores.pdf';

  async function setup(hostname: string) {
    const servicioSpy = jasmine.createSpyObj<RegistroService>('RegistroService', ['limpiar', 'consultar'], {
      actual: signal<RegistroEstatus | null>(null)
    });
    servicioSpy.consultar.and.returnValue(of(mockStatus));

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

  it('opens the terms modal on Neovalores before calling consultar and proceeds after acceptance', async () => {
    const { fixture, component, servicioSpy, routerSpy } = await setup('neovaloresform.meritop.com');

    component.form.setValue({ nacionalidad: 'V', cedula: '12345678' });
    component.validar();
    fixture.detectChanges();

    expect(component.mostrarTerminos()).toBeTrue();
    expect(fixture.nativeElement.querySelector('app-terms-modal')).not.toBeNull();
    expect(servicioSpy.consultar).not.toHaveBeenCalled();

    component.aceptarTerminos();
    fixture.detectChanges();

    expect(component.mostrarTerminos()).toBeFalse();
    expect(servicioSpy.consultar).toHaveBeenCalledOnceWith('V', '12345678');
    expect(routerSpy.navigate).toHaveBeenCalledOnceWith(['/registro']);
  });

  it('closes the modal without consulting when terms are cancelled on Neovalores', async () => {
    const { fixture, component, servicioSpy } = await setup('neovaloresform.meritop.com');

    component.form.setValue({ nacionalidad: 'V', cedula: '12345678' });
    component.validar();
    fixture.detectChanges();

    component.cancelarTerminos();
    fixture.detectChanges();

    expect(component.mostrarTerminos()).toBeFalse();
    expect(servicioSpy.consultar).not.toHaveBeenCalled();
  });

  it('does not open the terms modal when the cedula form is invalid', async () => {
    const { component, servicioSpy } = await setup('neovaloresform.meritop.com');

    component.form.setValue({ nacionalidad: 'V', cedula: '123' });
    component.validar();

    expect(component.mostrarTerminos()).toBeFalse();
    expect(servicioSpy.consultar).not.toHaveBeenCalled();
  });

  it('skips the terms modal and continues directly on XtraCash', async () => {
    const { component, servicioSpy, routerSpy } = await setup('xtracashform.meritop.com');

    component.form.setValue({ nacionalidad: 'V', cedula: '12345678' });
    component.validar();

    expect(component.mostrarTerminos()).toBeFalse();
    expect(servicioSpy.consultar).toHaveBeenCalledOnceWith('V', '12345678');
    expect(routerSpy.navigate).toHaveBeenCalledOnceWith(['/registro']);
  });
});
