import { localDateOf, type LocalDate } from '../../domain/localDate';
import type { Clock } from '../../application/ports';

export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }

  today(): LocalDate {
    return localDateOf(new Date());
  }
}
