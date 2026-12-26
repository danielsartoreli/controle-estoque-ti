import { describe, expect, it } from 'vitest';
import { getSerialNumberForCategory } from '../categoryUtils';

describe('getSerialNumberForCategory', () => {
  it('removes serial numbers from peripherals before saving', () => {
    expect(getSerialNumberForCategory('Periféricos', 'SN-123')).toBe('');
    expect(getSerialNumberForCategory('PERIFERICOS', 'SN-123')).toBe('');
  });

  it('preserves serial numbers for categories that require them', () => {
    expect(getSerialNumberForCategory('Notebooks', 'SN-123')).toBe('SN-123');
  });
});
