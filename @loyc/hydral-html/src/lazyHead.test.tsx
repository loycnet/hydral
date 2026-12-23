import { c, e, initUi, m, simpleReactivityAdapter } from '@loyc/hydral/react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';

import { htmlHead } from './head.js';
import { htmlLazyHead } from './lazyHead.js';

const { box } = simpleReactivityAdapter, colors = ['Red', 'Green', 'Blue'];

afterEach(cleanup);

test('htmlLazyHead has all that htmlHead has', () => {
    const getNames = ({ e, c, m, s, ...rest }: typeof htmlHead | typeof htmlLazyHead) =>
        [e, c, m, s, rest].map(part => Object.keys(part).sort());
    expect(getNames(htmlLazyHead)).toEqual(getNames(htmlHead));
});

test('a form shows at once; other widgets show nothing until they have loaded', async () => {
    initUi({ heads: htmlLazyHead, reactivity: simpleReactivityAdapter });
    render(<>
        <e.TextBox label="Name" value={box('Hydra')}/>
        <e.Select label="Few" value={box('Red')} options={colors}/>
        <e.Select label="Searchable" value={box('Red')} options={colors} searchable/>
        <c.Tabs selected={box('a')} tabs={[{ id: 'a', label: 'Tab', content: <m.Span>Content</m.Span> }]}/>
    </>);
    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Hydra');
    expect(screen.getByLabelText('Few').tagName).toBe('SELECT');
    expect([screen.queryByLabelText('Searchable'), screen.queryByText('Content')]).toEqual([null, null]);
    expect((await screen.findByLabelText('Searchable')).className).toContain('h-picker');
    expect(await screen.findByText('Content')).toBeTruthy();
});
