// @vitest-environment node
import { afterEach, describe, expect, test } from 'vitest';

import { combineDateAndTime, getLocalDate, getTimeOfDay, MsPerMinute } from './dates.js';

describe('T95 local dates and times of day across a change to daylight saving time', () => {
    const savedZone = process.env.TZ;
    afterEach(() => {
        // Assigning undefined would store the string 'undefined'
        if (savedZone === undefined)
            delete process.env.TZ;
        else
            process.env.TZ = savedZone;
    });

    test('3:00 PM on the day clocks spring forward is 15 hours on the clock, but 14 after midnight', () => {
        process.env.TZ = 'America/Chicago';
        const springForward = new Date(Date.UTC(2026, 2, 8));
        const at3pm = combineDateAndTime(springForward, 15 * 60 * MsPerMinute);
        expect([at3pm.getHours(), at3pm.getMinutes()]).toEqual([15, 0]);
        expect((at3pm.getTime() - combineDateAndTime(springForward, 0).getTime()) / (60 * MsPerMinute)).toBe(14);
        expect([getLocalDate(at3pm), getTimeOfDay(at3pm)]).toEqual([springForward, 15 * 60 * MsPerMinute]);
    });
});
