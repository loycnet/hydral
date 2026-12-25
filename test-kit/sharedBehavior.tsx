import { initUi, type Head } from '@loyc/hydral/react';
import { afterEach, beforeAll, describe } from 'vitest';
import { describeAliases } from './aliasScenarios.js';
import { describeEditors } from './editorScenarios.js';
import { describeLayout } from './layoutScenarios.js';
import { describeLists } from './listScenarios.js';
import { describeOverlays } from './overlayScenarios.js';
import type { Driver } from './driver.js';

/** Behavior that every head must have, whatever it looks like and whatever it renders to. A head's
 *  tests call this with a driver for its platform. */
export function describeSharedBehavior(head: Head, d: Driver) {
    describe('behavior shared by every head', () => {
        beforeAll(() => initUi({ heads: head }));
        afterEach(() => d.cleanup());

        describeAliases(head, d);
        describeEditors(d);
        describeOverlays(d);
        describeLayout(d);
        describeLists(d);
    });
}
