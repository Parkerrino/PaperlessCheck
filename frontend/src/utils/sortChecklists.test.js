import { describe, expect, it } from 'vitest';
import { filterChecklists } from './filterChecklists';
import { sortChecklists } from './sortChecklists';

const checklists = [
  { id: 3, title: 'Zulu', description: 'Team tasks', created_at: '2026-11-01T12:00:00Z' },
  { id: 1, title: 'Alpha', description: 'Team tasks', created_at: '2026-10-30T12:00:00Z' },
  { id: 2, title: 'Bravo', created_at: '2026-11-02T12:00:00Z' },
];

describe('sortChecklists', () => {
  it('sorts titles from A to Z', () => {
    const result = sortChecklists(checklists, 'title-asc');

    expect(result.map((checklist) => checklist.id)).toEqual([1, 2, 3]);
  });

  it('sorts titles from Z to A', () => {
    const result = sortChecklists(checklists, 'title-desc');

    expect(result.map((checklist) => checklist.id)).toEqual([3, 2, 1]);
  });

  it('uses German title collation', () => {
    const entries = [
      { id: 3, title: 'Ölwechsel' },
      { id: 2, title: 'Änderungen' },
      { id: 1, title: 'Apfel' },
    ];

    expect(sortChecklists(entries, 'title-asc').map(({ title }) => title))
      .toEqual(['Änderungen', 'Apfel', 'Ölwechsel']);
  });

  it('sorts by creation date from oldest to newest', () => {
    const result = sortChecklists(checklists, 'created_at-asc');

    expect(result.map((checklist) => checklist.id)).toEqual([1, 3, 2]);
  });

  it('sorts by creation date from newest to oldest', () => {
    const result = sortChecklists(checklists, 'created_at-desc');

    expect(result.map((checklist) => checklist.id)).toEqual([2, 3, 1]);
  });

  it('sorts equal titles by ascending ID in both directions', () => {
    const entries = [
      { id: 7, title: 'Alpha' },
      { id: 3, title: 'Alpha' },
    ];

    for (const sortBy of ['title-asc', 'title-desc']) {
      const result = sortChecklists(entries, sortBy);

      expect(result.map((checklist) => checklist.id)).toEqual([3, 7]);
    }
  });

  it('sorts equal dates by ascending ID in both directions', () => {
    const entries = [
      { id: 7, created_at: '2026-11-01T12:00:00Z' },
      { id: 3, created_at: '2026-11-01T12:00:00Z' },
    ];

    for (const sortBy of ['created_at-asc', 'created_at-desc']) {
      const result = sortChecklists(entries, sortBy);

      expect(result.map((checklist) => checklist.id)).toEqual([3, 7]);
    }
  });

  it('defaults to newest first for missing and unknown sort values', () => {
    for (const sortBy of [undefined, 'not-a-sort-option']) {
      expect(sortChecklists(checklists, sortBy).map(({ id }) => id))
        .toEqual([2, 3, 1]);
    }
  });

  it('returns a new empty array for empty input', () => {
    const entries = [];
    const result = sortChecklists(entries, 'created_at-desc');

    expect(result).toEqual([]);
    expect(result).not.toBe(entries);
  });

  it('does not mutate the source array or its checklist objects', () => {
    const entries = checklists.map((checklist) => Object.freeze({ ...checklist }));
    const sourceOrder = [...entries];
    const result = sortChecklists(entries, 'title-desc');

    expect(result).not.toBe(entries);
    expect(entries).toEqual(sourceOrder);
    expect(result).toEqual([entries[0], entries[2], entries[1]]);
    expect(result.every((checklist) => entries.includes(checklist))).toBe(true);
  });

  it('places missing or invalid dates last in both date directions', () => {
    const entries = [
      { id: 5, title: 'Invalid', created_at: 'not-a-date' },
      { id: 4, title: 'Newest', created_at: '2026-11-02T12:00:00Z' },
      { id: 2, title: 'Missing' },
      { id: 3, title: 'Null', created_at: null },
      { id: 1, title: 'Oldest', created_at: '2026-11-01T12:00:00Z' },
    ];

    expect(sortChecklists(entries, 'created_at-asc').map(({ id }) => id))
      .toEqual([1, 4, 2, 3, 5]);
    expect(sortChecklists(entries, 'created_at-desc').map(({ id }) => id))
      .toEqual([4, 1, 2, 3, 5]);
  });

  it('filters before sorting and returns no matches for an unmatched query', () => {
    const matches = filterChecklists(checklists, 'team');
    const filteredAndSorted = sortChecklists(matches, 'title-desc');

    expect(filteredAndSorted.map(({ id }) => id)).toEqual([3, 1]);
    expect(sortChecklists(filterChecklists(checklists, 'no match'), 'title-desc'))
      .toEqual([]);
  });
});
