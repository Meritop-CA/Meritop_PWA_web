import { InjectionToken } from '@angular/core';

export interface BrandConfig {
  logo: string;
  favicon: string;
  name: string;
  alt: string;
}

const DEFAULT_BRAND: BrandConfig = {
  logo: 'logo_version_color.png',
  favicon: 'isotipo_Xtracash.png',
  name: 'xtracash',
  alt: 'xtracash por Meritop'
};

const BRANDS_BY_HOST: Record<string, BrandConfig> = {
  'neovaloresform.meritop.com': {
    logo: 'NeovaloresFondoNegro.png',
    favicon: 'neovalores-icon.svg',
    name: 'Neovalores',
    alt: 'Neovalores'
  }
};

export function resolveBrandHost(hostname: string, search = ''): string {
  if ((hostname === 'localhost' || hostname === '127.0.0.1') && search) {
    const override = new URLSearchParams(search).get('brand')?.trim();
    if (override) {
      return override;
    }
  }
  return hostname;
}

export function brandForHost(hostname: string, search = ''): BrandConfig {
  const effectiveHost = resolveBrandHost(hostname, search).toLowerCase();
  return BRANDS_BY_HOST[effectiveHost] ?? DEFAULT_BRAND;
}

export const currentBrand = brandForHost(window.location.hostname, window.location.search);

export const CURRENT_BRAND = new InjectionToken<BrandConfig>('CURRENT_BRAND', {
  providedIn: 'root',
  factory: () => currentBrand
});
