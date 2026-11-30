import { Injectable } from '@angular/core';
import { resolveBrandHost } from './brand';

export interface RuntimeAppConfig {
  termsByDomain?: Record<string, string | null | undefined>;
}

@Injectable({ providedIn: 'root' })
export class AppConfigService {
  private termsByDomain: Record<string, string> = {};

  async load(fetcher: typeof fetch = (input, init) => fetch(input, init)): Promise<void> {
    try {
      const response = await fetcher('appsettings.json', { cache: 'no-store' });
      if (!response.ok) {
        this.termsByDomain = {};
        return;
      }
      const data = (await response.json()) as RuntimeAppConfig | null;
      this.setConfig(data);
    } catch {
      this.termsByDomain = {};
    }
  }

  setConfig(config: RuntimeAppConfig | null | undefined): void {
    const normalized: Record<string, string> = {};
    const entries = config?.termsByDomain;
    if (entries && typeof entries === 'object') {
      for (const [domain, url] of Object.entries(entries)) {
        const cleanDomain = domain.trim().toLowerCase();
        const cleanUrl = typeof url === 'string' ? url.trim() : '';
        if (cleanDomain && cleanUrl) {
          normalized[cleanDomain] = cleanUrl;
        }
      }
    }
    this.termsByDomain = normalized;
  }

  termsPdfUrlForHost(hostname: string, search = ''): string | null {
    const effectiveHost = resolveBrandHost(hostname, search).trim().toLowerCase();
    return this.termsByDomain[effectiveHost] ?? null;
  }

  termsPdfUrlForCurrentHost(): string | null {
    return this.termsPdfUrlForHost(window.location.hostname, window.location.search);
  }
}
