import type { IdGenerator } from '../../application/ports';

/** Short ids like "tm1x2k9ab3f": a time part and a random part. */
export class RandomIdGenerator implements IdGenerator {
  next(taken: ReadonlySet<string>): string {
    let id: string;
    do id = `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    while (taken.has(id));
    return id;
  }
}
