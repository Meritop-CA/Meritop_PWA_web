import { AppConfigService } from './app-config.service';

describe('AppConfigService', () => {
  const neovaloresPdf =
    'https://xtracash-frontend-assets-prd-k7f3x9q2.s3.us-east-1.amazonaws.com/contrato/Condiciones_Generales_Neo_Valores.pdf';

  it('loads appsettings.json with no-store and resolves terms URL by domain', async () => {
    const service = new AppConfigService();
    const fetcher = jasmine.createSpy('fetch').and.resolveTo(
      new Response(
        JSON.stringify({
          termsByDomain: {
            'neovaloresform.meritop.com': neovaloresPdf,
            'empty.meritop.com': '   '
          }
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    await service.load(fetcher);

    expect(fetcher).toHaveBeenCalledOnceWith('appsettings.json', { cache: 'no-store' });
    expect(service.termsPdfUrlForHost('neovaloresform.meritop.com')).toBe(neovaloresPdf);
    expect(service.termsPdfUrlForHost('NEOVALORESFORM.MERITOP.COM')).toBe(neovaloresPdf);
    expect(service.termsPdfUrlForHost('xtracashform.meritop.com')).toBeNull();
    expect(service.termsPdfUrlForHost('empty.meritop.com')).toBeNull();
  });

  it('supports ?brand= override only on localhost and ignores it on production domains', () => {
    const service = new AppConfigService();
    service.setConfig({
      termsByDomain: {
        'neovaloresform.meritop.com': neovaloresPdf
      }
    });

    expect(service.termsPdfUrlForHost('localhost', '?brand=neovaloresform.meritop.com')).toBe(neovaloresPdf);
    expect(service.termsPdfUrlForHost('xtracashform.meritop.com', '?brand=neovaloresform.meritop.com')).toBeNull();
  });

  it('falls back to no contracts if appsettings.json is missing or fails to load', async () => {
    const service = new AppConfigService();
    await service.load(async () => new Response('Not Found', { status: 404 }));
    expect(service.termsPdfUrlForHost('neovaloresform.meritop.com')).toBeNull();
    expect(service.logoScaleForHost('neovaloresform.meritop.com')).toBe(1);

    await service.load(async () => {
      throw new Error('Network error');
    });
    expect(service.termsPdfUrlForHost('neovaloresform.meritop.com')).toBeNull();
    expect(service.logoScaleForHost('neovaloresform.meritop.com')).toBe(1);
  });

  it('resolves logoScaleByDomain with clamping, invalid fallback, and localhost-only override', () => {
    const service = new AppConfigService();
    service.setConfig({
      logoScaleByDomain: {
        'neovaloresform.meritop.com': 1.25,
        'too-small.meritop.com': 0.1,
        'too-large.meritop.com': 10,
        'zero.meritop.com': 0,
        'negative.meritop.com': -2
      }
    });

    expect(service.logoScaleForHost('neovaloresform.meritop.com')).toBe(1.25);
    expect(service.logoScaleForHost('NEOVALORESFORM.MERITOP.COM')).toBe(1.25);
    expect(service.logoScaleForHost('localhost', '?brand=neovaloresform.meritop.com')).toBe(1.25);
    expect(service.logoScaleForHost('xtracashform.meritop.com', '?brand=neovaloresform.meritop.com')).toBe(1);
    expect(service.logoScaleForHost('xtracashform.meritop.com')).toBe(1);
    expect(service.logoScaleForHost('too-small.meritop.com')).toBe(0.5);
    expect(service.logoScaleForHost('too-large.meritop.com')).toBe(2.5);
    expect(service.logoScaleForHost('zero.meritop.com')).toBe(1);
    expect(service.logoScaleForHost('negative.meritop.com')).toBe(1);
  });
});
