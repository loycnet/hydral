// @vitest-environment node
import { useState } from 'react';
import { expect, test } from 'vitest';

import { Box } from './components.js';
import { renderForTest } from './testing.js';
import { TextInput } from './TextInput.js';

test('Regression_2026_12_11: copying a hidden password neither copies it nor exits the app', async () => {
    let exited = false;
    const t = await renderForTest(<TextInput value="secret" secureTextEntry autoFocus
                                            style={{ width: 100, height: 20 }}/>);
    void t.app.exited.then(() => exited = true);
    await t.press('Ctrl+A', 'Ctrl+C', 'Ctrl+X');
    expect(exited).toBe(false);
    expect(t.output).not.toContain('\x1b]52;');
    expect(t.screen()).toBe('••••••');
    t.app.exit();
});

test('Regression_2026_12_10: Alt+H hovers a text input instead of inserting text', async () => {
    const changes: string[] = [], hover: string[] = [];
    const t = await renderForTest(<Editor/>);
    await t.press('Alt+H');
    expect(changes).toEqual([]);
    expect(hover).toEqual(['']);
    await t.press('Ctrl+H');
    expect(changes).toEqual(['ab']);
    t.app.exit();

    function Editor() {
        const [value, setValue] = useState('abc');
        return <Box onPointerEnter={e => hover.push(e.pointerType)}>
            <TextInput value={value} autoFocus style={{ width: 100, height: 20 }}
                       onChangeText={text => {
                           changes.push(text);
                           setValue(text);
                       }}/>
        </Box>;
    }
});
