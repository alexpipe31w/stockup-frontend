import { describe, it, expect } from 'vitest';
import { togglePin } from './useNavPins';

describe('togglePin', () => {
  it('añade al final', () => {
    expect(togglePin(['a', 'b'], 'c')).toEqual(['a', 'b', 'c']);
  });
  it('quita si ya está', () => {
    expect(togglePin(['a', 'b', 'c'], 'b')).toEqual(['a', 'c']);
  });
  it("devuelve 'full' con 5 al añadir", () => {
    expect(togglePin(['a', 'b', 'c', 'd', 'e'], 'f')).toBe('full');
  });
  it('quitar funciona con la lista llena', () => {
    expect(togglePin(['a', 'b', 'c', 'd', 'e'], 'c')).toEqual(['a', 'b', 'd', 'e']);
  });
  it('no muta la entrada', () => {
    const input = ['a', 'b'];
    togglePin(input, 'c');
    togglePin(input, 'a');
    expect(input).toEqual(['a', 'b']);
  });
});
