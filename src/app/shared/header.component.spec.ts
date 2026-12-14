import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppConfigService } from '../core/app-config.service';
import { CURRENT_BRAND, brandForHost } from '../core/brand';
import { HeaderComponent } from './header.component';

describe('HeaderComponent', () => {
  async function setup(hostname: string, logoScaleByDomain: Record<string, number>) {
    const appConfig = new AppConfigService();
    appConfig.setConfig({ logoScaleByDomain });
    spyOn(appConfig, 'logoScaleForCurrentHost').and.callFake(() => appConfig.logoScaleForHost(hostname));

    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [
        provideRouter([]),
        { provide: CURRENT_BRAND, useValue: brandForHost(hostname) },
        { provide: AppConfigService, useValue: appConfig }
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('applies --logo-scale from runtime config for configured domains', async () => {
    const fixture = await setup('neovaloresform.meritop.com', { 'neovaloresform.meritop.com': 1.25 });
    const img: HTMLImageElement = fixture.nativeElement.querySelector('.hdr__partner');

    expect(img.style.getPropertyValue('--logo-scale')).toBe('1.25');
  });

  it('defaults --logo-scale to 1 for domains without an entry', async () => {
    const fixture = await setup('xtracashform.meritop.com', { 'neovaloresform.meritop.com': 1.25 });
    const img: HTMLImageElement = fixture.nativeElement.querySelector('.hdr__partner');

    expect(img.style.getPropertyValue('--logo-scale')).toBe('1');
  });
});
