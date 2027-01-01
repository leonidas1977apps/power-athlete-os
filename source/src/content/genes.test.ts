import { describe, expect, it } from 'vitest';
import { explain } from './genes';

describe('gene explanations', () => {
  it('finds the gene in a result with its letters', () => expect(explain(['ACE DD', 'PPARG, CC']).map((x) => x.gene)).toEqual(['ACE', 'PPARG']));
  it('says nothing about a gene it does not know', () => expect(explain(['XYZ9 AA'])).toEqual([]));
});
