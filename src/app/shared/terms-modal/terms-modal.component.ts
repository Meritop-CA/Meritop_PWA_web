import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import { PdfLoaderService } from './pdf-loader.service';

const SCROLL_BOTTOM_TOLERANCE_PX = 24;

@Component({
  selector: 'app-terms-modal',
  standalone: true,
  templateUrl: './terms-modal.component.html',
  styleUrl: './terms-modal.component.scss'
})
export class TermsModalComponent implements AfterViewInit, OnDestroy {
  private readonly pdfLoader = inject(PdfLoaderService);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly pdfUrl = input.required<string>();
  readonly brandName = input<string>('');

  readonly accepted = output<void>();
  readonly cancelled = output<void>();

  @ViewChild('scrollContainer', { static: true })
  private scrollContainerRef!: ElementRef<HTMLElement>;

  @ViewChild('pagesHost', { static: true })
  private pagesHostRef!: ElementRef<HTMLElement>;

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly pageCount = signal(0);
  readonly scrolledToEnd = signal(false);

  private abortController: AbortController | null = null;
  private previousBodyOverflow = '';

  ngAfterViewInit(): void {
    this.previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    void this.loadPdf();
  }

  ngOnDestroy(): void {
    this.abortController?.abort();
    document.body.style.overflow = this.previousBodyOverflow;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.cancel();
  }

  async loadPdf(): Promise<void> {
    this.abortController?.abort();
    const controller = new AbortController();
    this.abortController = controller;

    this.loading.set(true);
    this.error.set(null);
    this.scrolledToEnd.set(false);
    this.pageCount.set(0);

    try {
      const result = await this.pdfLoader.renderIntoContainer(
        this.pdfUrl(),
        this.pagesHostRef.nativeElement,
        controller.signal
      );

      if (controller.signal.aborted) {
        return;
      }

      this.pageCount.set(result.pageCount);
      this.loading.set(false);
      this.cdr.detectChanges();
      this.checkIfAtBottom();
    } catch {
      if (controller.signal.aborted) {
        return;
      }
      this.loading.set(false);
      this.error.set('No pudimos cargar el documento de términos y condiciones. Intenta nuevamente.');
    }
  }

  onScroll(): void {
    this.checkIfAtBottom();
  }

  accept(): void {
    if (!this.scrolledToEnd() || this.loading() || this.error()) {
      return;
    }
    this.accepted.emit();
  }

  cancel(): void {
    this.cancelled.emit();
  }

  private checkIfAtBottom(): void {
    if (this.loading() || this.error() || this.scrolledToEnd()) {
      return;
    }
    const el = this.scrollContainerRef.nativeElement;
    const reachedEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - SCROLL_BOTTOM_TOLERANCE_PX;
    if (reachedEnd) {
      this.scrolledToEnd.set(true);
    }
  }
}
