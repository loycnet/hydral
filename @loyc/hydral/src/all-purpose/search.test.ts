import { describe, expect, test } from 'vitest';

import { findMatches, scoreMatch } from './search.js';

describe('T44 search ranking', () => {
    test.each([
        ['Food fi', 'Food fight', 2001],
        ['food fi', 'Food fight', 2000],
        ['fi', 'Food fight', 1001],
        ['FIG', 'Food fight', 1000],
        ['fi', 'affix fight', 1001], // the word start counts, though "fi" first appears inside "affix"
        ['oo', 'Food fight', 1],
        ['OO', 'Food fight', 0],
        ['fo fi', 'Food fight', 3],
        ['od gh', 'Food fight', 0],
        ['fi fo', 'Food fight', -1], // the words must appear in order
        ['tank', 'Food fight', -1],
        ['', 'Food fight', 2001],
    ])('scoreMatch(%j, %j) is %d', (query, text, score) => {
        expect(scoreMatch(query, text)).toBe(score);
    });

    test('findMatches lists the matches best first, keeping the order of equal ones', () => {
        const fluids = ['Saltwater', 'Water', 'brine', 'Wastewater', 'Fresh water', 'Oil'];
        expect(findMatches('wat', fluids, s => s)).toEqual(['Water', 'Fresh water', 'Saltwater', 'Wastewater']);
        expect(findMatches('  ', fluids, s => s)).toEqual(fluids);
    });

    test('Regression_2026_12_PrefixBeatsCaseSensitiveSubstring', () => {
        expect(scoreMatch('s', 'Submersible')).toBe(2000);
        expect(scoreMatch('w', 'Fresh Waterworks')).toBe(1000);
        expect(findMatches('s', ['Piston', 'Submersible', 'Screw'], s => s))
            .toEqual(['Submersible', 'Screw', 'Piston']);
    });
});
