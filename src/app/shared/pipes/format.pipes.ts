import { Pipe, PipeTransform } from '@angular/core';
import { label, money, pricePeriod, relativeTime } from '../../core/utils/format';

@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(value: string | number | null | undefined, currency = 'TZS', compact = false): string {
    return money(value, currency, compact);
  }
}

@Pipe({ name: 'period' })
export class PeriodPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return pricePeriod(value);
  }
}

@Pipe({ name: 'label' })
export class LabelPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return label(value);
  }
}

@Pipe({ name: 'ago' })
export class AgoPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return relativeTime(value);
  }
}

export const FORMAT_PIPES = [MoneyPipe, PeriodPipe, LabelPipe, AgoPipe] as const;
