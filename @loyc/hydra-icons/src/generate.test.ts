// Tests functions of the generator, which is not published, so testpack skips this test
// ("nontest" in the root package.json).
import { describe, expect, it } from 'vitest';

import { addTerminalText, formatModule, splitByPopularity } from '../scripts/generate.mjs';

const layers = [{ d: 'M0 0h24v24z' }];

describe('the generator', () => {
    it('fails if terminal.json lacks an icon, naming each icon it lacks', () => {
        const icons = [{ name: 'alarm', layers }, { name: 'bolt', layers }, { name: 'cake', layers }];
        expect(() => addTerminalText(icons, { bolt: ['ϟ', 3] })).toThrow(/2 icons: alarm, cake$/);
    });
    it('writes a compact ES module with the terminal text and emoji, without the stars', () => {
        const [icon] = addTerminalText([{ name: 'alarm', layers }], { alarm: ['◷', 3, '⏰'] });
        expect(formatModule(icon))
            .toBe('export default{terminalText:"◷",terminalEmoji:"⏰",layers:[{d:"M0 0h24v24z"}]}\n');
        const [plain] = addTerminalText([{ name: 'bolt', layers, viewBox: '0 0 9 9' }], { bolt: ['ϟ', 3] });
        expect(formatModule(plain))
            .toBe('export default{terminalText:"ϟ",layers:[{d:"M0 0h24v24z"}],viewBox:"0 0 9 9"}\n');
    });
    it('splits the icons into the most popular and the rest, each sorted by name', () => {
        const icons = ['alarm', 'bolt', 'cake', 'dog'].map(name => ({ name }));
        const parts: { name: string }[][] = splitByPopularity(icons, { dog: 9, bolt: 5, alarm: 5 }, 2);
        // Ties go to the name that sorts first, and a name without popularity has 0
        expect(parts.map(part => part.map(icon => icon.name))).toEqual([['alarm', 'dog'], ['bolt', 'cake']]);
    });
});
