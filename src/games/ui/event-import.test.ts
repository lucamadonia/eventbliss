import { describe, expect, it } from 'vitest';
import { importChoices, selectedGuests } from './event-import';

const people = (...names: string[]) => names.map((name, i) => ({ id: String(i), name }));

describe('event participant import', () => {
  it('excludes existing seats, duplicate names and empty entries', () => {
    const choices = importChoices(people(' Lara  W. ', '  ', 'BEN', 'ben ', 'Tom'), people('lara w.'));
    expect(choices.map(c => c.reason)).toEqual(['duplicate', null, 'duplicate', null]);
    expect(selectedGuests(choices, null, 2).map(p => p.name)).toEqual(['BEN', 'Tom']);
  });

  it('respects user selection and remaining capacity when another player joins', () => {
    const choices = importChoices(people('Liv', 'Jana', 'Rob'), []);
    expect(selectedGuests(choices, null, 2).map(p => p.name)).toEqual(['Liv', 'Jana']);
    const picked = new Set(['1', '2']);
    expect(selectedGuests(choices, picked, 1).map(p => p.name)).toEqual(['Jana']);
    expect(selectedGuests(choices, picked, 0)).toEqual([]);
    expect(selectedGuests(choices, new Set(), 2)).toEqual([]);
    expect(selectedGuests(importChoices(people('Liv', 'Jana', 'Rob'), people('Jana')), picked, 1)[0].name).toBe('Rob');
  });

  it('does not silently truncate names or split an emoji', () => {
    const choices = importChoices(people('Lu🦊', 'Lu🦊x'), [], 3);
    expect(choices.map(c => c.reason)).toEqual([null, 'long']);
    expect(selectedGuests(choices, null, 2).map(p => p.name)).toEqual(['Lu🦊']);
  });
});
