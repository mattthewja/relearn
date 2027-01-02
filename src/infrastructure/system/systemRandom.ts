import type { RandomSource } from '../../application/ports';

export class SystemRandom implements RandomSource {
  next(): number {
    return Math.random();
  }
}
