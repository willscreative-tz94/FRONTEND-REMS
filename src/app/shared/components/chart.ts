import { AfterViewInit, Component, ElementRef, OnDestroy, effect, input, viewChild } from '@angular/core';
import { Chart, ChartConfiguration, ChartType, registerables } from 'chart.js';

Chart.register(...registerables);

/** Brand-aware Chart.js wrapper: re-renders when inputs change, reads colours from CSS variables. */
@Component({
  selector: 'app-chart',
  template: `<div class="relative" [style.height]="height()"><canvas #canvas></canvas></div>`,
})
export class ChartComponent implements AfterViewInit, OnDestroy {
  readonly type = input<ChartType>('bar');
  readonly labels = input<string[]>([]);
  readonly datasets = input<ChartConfiguration['data']['datasets']>([]);
  readonly height = input('260px');
  readonly options = input<ChartConfiguration['options']>({});
  readonly money = input(false);

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private chart: Chart | null = null;
  private ready = false;

  constructor() {
    effect(() => {
      this.labels();
      this.datasets();
      this.type();
      if (this.ready) this.render();
    });
  }

  ngAfterViewInit(): void {
    this.ready = true;
    this.render();
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }

  private render(): void {
    this.chart?.destroy();
    const css = getComputedStyle(document.documentElement);
    const text = css.getPropertyValue('--chart-text').trim() || '#64748b';
    const grid = css.getPropertyValue('--chart-grid').trim() || '#e2e8f0';
    const round = ['doughnut', 'pie', 'polarArea'].includes(this.type());
    const fmt = (v: number | string) => {
      const n = Number(v);
      if (!this.money()) return n.toLocaleString();
      return n >= 1e9 ? (n / 1e9).toFixed(1) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(0) + 'K' : String(n);
    };

    this.chart = new Chart(this.canvas().nativeElement, {
      type: this.type(),
      data: { labels: this.labels(), datasets: this.datasets() },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: round || this.datasets().length > 1, position: round ? 'right' : 'top', labels: { color: text, usePointStyle: true, boxWidth: 8, font: { family: 'Nunito', weight: 600 } } },
          tooltip: { callbacks: this.money() ? { label: (c) => `${c.dataset.label ?? ''}: ${Number(c.raw).toLocaleString()}` } : {} },
        },
        scales: round
          ? {}
          : {
              x: { ticks: { color: text, font: { family: 'Nunito' } }, grid: { display: false } },
              y: { beginAtZero: true, ticks: { color: text, callback: fmt, font: { family: 'Nunito' } }, grid: { color: grid } },
            },
        ...this.options(),
      },
    });
  }
}

/** Palette that follows the agency brand. */
export function brandPalette(): string[] {
  const css = getComputedStyle(document.documentElement);
  const v = (n: string) => css.getPropertyValue(n).trim();
  return [v('--color-brand-500'), v('--color-accent-500'), '#10b981', '#f59e0b', '#8b5cf6', v('--color-brand-300'), '#06b6d4', v('--color-accent-300'), '#64748b'];
}
