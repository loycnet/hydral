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

test('Bug_2026_12_22c: a text input shows the start of a long value, and its caret only while it has the focus',
     async () => {
    const t = await renderForTest(<Box>
        <TextInput value="start middle and the end" style={{ width: 100, height: 20 }}/>
        <TextInput value="b" style={{ width: 100, height: 20 }}/>
    </Box>);
    expect(t.lines()[0]).toBe('start midd');
    await t.press('Tab');
    expect(t.lines()[0]).toBe('d the end');
    await t.press('Tab');
    expect(t.lines()[0]).toBe('start midd');
    await t.click(8, 0);
    await t.press('Shift+ArrowRight', 'Ctrl+C');
    expect(t.output).toContain(`\x1b]52;c;${btoa('d')}`);
    t.app.exit();
});

test('Bug_2026_12_22c: a multi-line text input shows its first rows until it gets the focus, and stays scrolled '
     + 'after that, as a <textarea> does', async () => {
    const show = (value: string) => <TextInput multiline value={value} style={{ width: 100, height: 40 }}/>;
    const t = await renderForTest(show('1\n2\n3\n4'));
    expect(t.screen()).toBe('1\n2');
    await t.press('Tab');
    expect(t.screen()).toBe('3\n4');
    await t.click(0, 10);
    expect(t.screen()).toBe('3\n4');
    t.app.render(show('1\n2\n3'));
    await t.settle();
    expect(t.screen()).toBe('2\n3');
    t.app.exit();
});

test('Regression_2026_12_WordPrefix: Ctrl+Left includes a word\'s prepended format character', async () => {
    const changes: string[] = [];
    const t = await renderForTest(<TextInput value={'\u0600123 abc'} autoFocus
                                            onChangeText={text => changes.push(text)}/>);
    await t.press('Home', 'Ctrl+ArrowRight', 'Ctrl+ArrowLeft', 'Delete');
    expect(changes).toEqual(['23 abc']);
    t.app.exit();
});
