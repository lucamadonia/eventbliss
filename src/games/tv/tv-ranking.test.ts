import { describe, expect, it } from 'vitest';
import { rankForDisplay } from './tv-ranking';

describe('TV presentation of scores', () => {
  it('uses shared places while retaining the actual game scores', () => {
    const scores = [0, -2, 1, 1, 0].map((score, i) => ({ name: 'P' + i, score }));
    const rows = rankForDisplay(scores, { P1: 2 });
    expect(rows.map(p => p.rank)).toEqual([1, 1, 3, 3, 5]);
    expect(rows.map(p => p.points)).toEqual([1, 1, 0, 0, -2]);
    expect(rows[4].prevRank).toBe(2);
    expect(scores[0].score).toBe(0);
  });

  it('keeps stable keys on reorder and includes every joint champion', () => {
    const players = ['Alex', 'Ben', 'Bea', 'Alex'].map((name, i) => ({ name, score: 9, color: String(i) }));
    const before = rankForDisplay(players);
    expect(before.every(p => p.rank === 1)).toBe(true);
    players[3].score++;
    expect(rankForDisplay(players)[0].id).toBe(before[3].id);
    expect(new Set(rankForDisplay([...players, players[0]]).map(p => p.id)).size).toBe(5);
  });
});
