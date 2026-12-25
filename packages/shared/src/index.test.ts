import { describe, expect, it } from 'vitest';
import { TAVLO_PILLARS } from './index.js';

describe('TAVLO_PILLARS', () => {
  it('defines the four core product pillars in order', () => {
    expect(TAVLO_PILLARS.map((p) => p.title)).toEqual([
      'Writing',
      'Organising',
      'Connecting',
      'Discovering',
    ]);
  });
});
