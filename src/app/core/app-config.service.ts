import { Injectable } from '@angular/core';
import { resolveBrandHost } from './brand';

export interface RuntimeAppConfig {
  termsByDomain?: Record<string, string | null | undefined>;
  logoScaleByDomain?: Record<string, number | null | undefined>;
}

const DEFAULT_LOGO_SCALE = 1;
const MIN_LOGO_SCALE = 0.5;
const MAX_LOGO_SCALE = 2.5;

@Injectable({ providedIn: 'root' })
export class AppConfigService {
  private termsByDomain: Record<string, string> = {};
  private logoScaleByDomain: Record<string, number> = {};

  async load(fetcher: typeof fetch = (input, init) => fetch(input, init)): Promise<void> {
    try {
      const response = await fetcher('appsettings.json', { cache: 'no-store' });
      if (!response.ok) {
        this.termsByDomain = {};
        this.logoScaleByDomain = {};
        return;
      }
      const data = (await response.json()) as RuntimeAppConfig | null;
      this.setConfig(data);
    } catch {
      this.termsByDomain = {};
      this.logoScaleByDomain = {};
    }
  }

  setConfig(config: RuntimeAppConfig | null | undefined): void {
    const normalizedTerms: Record<string, string> = {};
    const termEntries = config?.termsByDomain;
    if (termEntries && typeof termEntries === 'object') {
      for (const [domain, url] of Object.entries(termEntries)) {
        const cleanDomain = domain.trim().toLowerCase();
        const cleanUrl = typeof url === 'string' ? url.trim() : '';
        if (cleanDomain && cleanUrl) {
          normalizedTerms[cleanDomain] = cleanUrl;
        }
      }
    }
    this.termsByDomain = normalizedTerms;

    const normalizedScales: Record<string, number> = {};
    const scaleEntries = config?.logoScaleByDomain;
    if (scaleEntries && typeof scaleEntries === 'object') {
      for (const [domain, scale] of Object.entries(scaleEntries)) {
        const cleanDomain = domain.trim().toLowerCase();
        if (cleanDomain && typeof scale === 'number' && Number.isFinite(scale) && scale > 0) {
          normalizedScales[cleanDomain] = Math.min(MAX_LOGO_SCALE, Math.max(MIN_LOGO_SCALE, scale));
        }
      }
    }
    this.logoScaleByDomain = normalizedScales;
  }

  termsPdfUrlForHost(hostname: string, search = ''): string | null {
    const effectiveHost = resolveBrandHost(hostname, search).trim().toLowerCase();
    return this.termsByDomain[effectiveHost] ?? null;
  }

  termsPdfUrlForCurrentHost(): string | null {
    return this.termsPdfUrlForHost(window.location.hostname, window.location.search);
  }

  logoScaleForHost(hostname: string, search = ''): number {
    const effectiveHost = resolveBrandHost(hostname, search).trim().toLowerCase();
    return this.logoScaleByDomain[effectiveHost] ?? DEFAULT_LOGO_SCALE;
  }

  logoScaleForCurrentHost(): number {
    return this.logoScaleForHost(window.location.hostname, window.location.search);
  }
}
