import { Injectable } from '@angular/core';

export interface PdfRenderResult {
  pageCount: number;
}

@Injectable({ providedIn: 'root' })
export class PdfLoaderService {
  private workerConfigured = false;

  async renderIntoContainer(
    url: string,
    container: HTMLElement,
    signal?: AbortSignal
  ): Promise<PdfRenderResult> {
    const pdfjs = await import('pdfjs-dist');
    if (!this.workerConfigured) {
      pdfjs.GlobalWorkerOptions.workerSrc = 'assets/pdfjs/pdf.worker.min.mjs';
      this.workerConfigured = true;
    }

    const loadingTask = pdfjs.getDocument({ url });
    const abortHandler = () => {
      void loadingTask.destroy();
    };
    signal?.addEventListener('abort', abortHandler, { once: true });

    try {
      const pdf = await loadingTask.promise;
      try {
        if (signal?.aborted) {
          return { pageCount: 0 };
        }

        container.replaceChildren();
        const referenceWidth = container.clientWidth || container.parentElement?.clientWidth || 320;
        const availableWidth = Math.max(referenceWidth - 24, 280);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
          if (signal?.aborted) {
            return { pageCount: 0 };
          }

          const page = await pdf.getPage(pageNumber);
          const unscaledViewport = page.getViewport({ scale: 1 });
          const cssScale = availableWidth / unscaledViewport.width;
          const renderViewport = page.getViewport({ scale: cssScale * dpr });

          const canvas = document.createElement('canvas');
          canvas.className = 'terms-pdf-page';
          canvas.width = Math.floor(renderViewport.width);
          canvas.height = Math.floor(renderViewport.height);
          canvas.style.width = `${Math.floor(unscaledViewport.width * cssScale)}px`;
          canvas.style.height = `${Math.floor(unscaledViewport.height * cssScale)}px`;
          canvas.setAttribute('aria-label', `Página ${pageNumber} de ${pdf.numPages}`);

          const context = canvas.getContext('2d');
          if (!context) {
            throw new Error('No se pudo inicializar el contexto de renderizado del PDF.');
          }

          await page.render({ canvasContext: context, viewport: renderViewport }).promise;
          page.cleanup();

          if (signal?.aborted) {
            return { pageCount: 0 };
          }

          container.appendChild(canvas);
        }

        return { pageCount: pdf.numPages };
      } finally {
        await pdf.destroy();
      }
    } finally {
      signal?.removeEventListener('abort', abortHandler);
    }
  }
}
