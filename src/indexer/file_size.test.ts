import { describe, expect, it } from 'vitest';
import { fileSize } from './file_size.ts';

describe('fileSize', () => {
  it.each([
    [['163840'], 500, 163840],
    [[163840], undefined, 163840],
    [['14384 bytes'], 500, 500],
    [['14384 bytes'], undefined, 14384],
    [undefined, 500, 500],
    [['unknown'], undefined, 0],
    [undefined, undefined, 0],
    [[-5], undefined, 0],
  ])('gives the size of %j held as %s', (contentSize, heldSize, expected) => {
    expect(Number(fileSize(contentSize, heldSize))).toBe(expected);
  });

  it('gives a BigInt, as the database column expects', () => {
    expect(typeof fileSize(['10'])).toBe('bigint');
    expect(fileSize(BigInt(12), 500) === BigInt(12)).toBe(true);
  });
});
