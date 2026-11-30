import { TestBed } from '@angular/core/testing';
import { TermsModalComponent } from './terms-modal.component';
import { PdfLoaderService } from './pdf-loader.service';

describe('TermsModalComponent', () => {
  const pdfUrl = 'https://example.com/terms.pdf';

  async function setup(renderImpl: PdfLoaderService['renderIntoContainer']) {
    const loaderSpy = jasmine.createSpyObj<PdfLoaderService>('PdfLoaderService', ['renderIntoContainer']);
    loaderSpy.renderIntoContainer.and.callFake(renderImpl);

    await TestBed.configureTestingModule({
      imports: [TermsModalComponent],
      providers: [{ provide: PdfLoaderService, useValue: loaderSpy }]
    }).compileComponents();

    const fixture = TestBed.createComponent(TermsModalComponent);
    fixture.componentRef.setInput('pdfUrl', pdfUrl);
    fixture.componentRef.setInput('brandName', 'Neovalores');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    return { fixture, component: fixture.componentInstance, loaderSpy };
  }

  it('keeps Accept disabled until the user scrolls to the end of a tall PDF', async () => {
    const { fixture, component } = await setup(async (_url, container) => {
      const page = document.createElement('div');
      page.style.height = '2000px';
      container.appendChild(page);
      return { pageCount: 3 };
    });

    const bodyEl: HTMLElement = fixture.nativeElement.querySelector('.terms-body');
    const acceptBtn: HTMLButtonElement = fixture.nativeElement.querySelector('.terms-actions .m-btn:not(.m-btn--ghost)');

    expect(component.scrolledToEnd()).toBeFalse();
    expect(acceptBtn.disabled).toBeTrue();

    const acceptedSpy = jasmine.createSpy('accepted');
    component.accepted.subscribe(acceptedSpy);

    bodyEl.scrollTop = bodyEl.scrollHeight;
    bodyEl.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();

    expect(component.scrolledToEnd()).toBeTrue();
    expect(acceptBtn.disabled).toBeFalse();

    acceptBtn.click();
    expect(acceptedSpy).toHaveBeenCalledTimes(1);
  });

  it('enables Accept automatically when the PDF fits without scrolling', async () => {
    const { fixture, component } = await setup(async (_url, container) => {
      const page = document.createElement('div');
      page.style.height = '40px';
      container.appendChild(page);
      return { pageCount: 1 };
    });

    expect(component.scrolledToEnd()).toBeTrue();
  });

  it('shows an error alert with a fallback PDF link and keeps Accept disabled on load failure', async () => {
    const { fixture, component } = await setup(async () => {
      throw new Error('Network failure');
    });

    const alertEl: HTMLElement | null = fixture.nativeElement.querySelector('.m-alert.danger');
    const fallbackLink: HTMLAnchorElement | null = fixture.nativeElement.querySelector('.terms-fallback-link');
    const acceptBtn: HTMLButtonElement = fixture.nativeElement.querySelector('.terms-actions .m-btn:not(.m-btn--ghost)');

    expect(alertEl).not.toBeNull();
    expect(fallbackLink?.getAttribute('href')).toBe(pdfUrl);
    expect(component.scrolledToEnd()).toBeFalse();
    expect(acceptBtn.disabled).toBeTrue();
  });

  it('emits cancelled when clicking Cancel', async () => {
    const { fixture, component } = await setup(async () => ({ pageCount: 1 }));
    const cancelledSpy = jasmine.createSpy('cancelled');
    component.cancelled.subscribe(cancelledSpy);

    const cancelBtn: HTMLButtonElement = fixture.nativeElement.querySelector('.m-btn--ghost');
    cancelBtn.click();

    expect(cancelledSpy).toHaveBeenCalledTimes(1);
  });
});
