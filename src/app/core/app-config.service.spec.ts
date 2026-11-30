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

    await service.load(async () => {
      throw new Error('Network error');
    });
    expect(service.termsPdfUrlForHost('neovaloresform.meritop.com')).toBeNull();
  });
});
