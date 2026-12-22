import type { IconData } from '@loyc/hydra/react';
import Check from '@loyc/hydra-icons/Check';
import CheckCircle from '@loyc/hydra-icons/CheckCircle';
import DeployedCode from '@loyc/hydra-icons/DeployedCode';
import Search from '@loyc/hydra-icons/Search';
import Icon3dRotation from '@loyc/hydra-icons-more/Icon3dRotation';
import { describe, expect, expectTypeOf, it } from 'vitest';

describe('icon modules', () => {
    it('put the opacity-.3 path of a two-tone icon in a faint layer under the main one', () => {
        expect(CheckCircle.layers).toEqual([
            { d: 'M12 4c-4.41 0-8 3.59-8 8s3.59 8 8 8 8-3.59 8-8-3.59-8-8-8zm-2 13-4-4 1.41-1.41L10 14.17'
                + 'l6.59-6.59L18 9l-8 8z', color: 'faint' },
            { d: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8'
                + 's3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm4.59-12.42L10 14.17l-2.59-2.58L6 13l4 4 8-8z' },
        ]);
    });
    it('give the terminal text from terminal.json, without its star rating', () => {
        expect(Check).toEqual({
            terminalText: expect.stringMatching(/^\S+$/),
            layers: [{ d: 'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z' }],
        });
    });
    it('keep the coordinates of icons that only Material Symbols has, with its viewBox', () => {
        expect(DeployedCode.viewBox).toBe('0 -960 960 960');
        expect(DeployedCode.layers).toHaveLength(1);
        // The path starts at (450, -154)
        const numbers = DeployedCode.layers[0].d.match(/^m(\d+)-(\d+)/i)!.slice(1).map(Number);
        for (const n of numbers) {
            expect(n).toBeGreaterThan(0);
            expect(n).toBeLessThan(960);
        }
    });
    it('are in @loyc/hydra-icons if popular, and in @loyc/hydra-icons-more otherwise', () => {
        expect(Search.layers.length).toBeGreaterThan(0);
        // 3d_rotation, whose name starts with a digit, which gets the prefix Icon
        expect(Icon3dRotation.layers[0].d).toMatch(/^M7\.53 21\.48/);
    });
    it('are typed as IconData, through "exports" in package.json', () => {
        expectTypeOf(CheckCircle).toEqualTypeOf<IconData>();
        expectTypeOf(Icon3dRotation).toEqualTypeOf<IconData>();
    });
});
