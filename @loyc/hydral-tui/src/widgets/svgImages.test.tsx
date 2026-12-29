// @vitest-environment node
import { inflateSync } from 'node:zlib';
import { initUi, m, s } from '@loyc/hydral/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';

import { loadRasterizer } from '../cells/rasterizer.js';
import { Box, Text } from '../host/components.js';
import { renderTui, type TuiApp, type TuiOptions } from '../host/session.js';
import { renderForTest, type TestTerminal } from '../host/testing.js';
import { tuiHead } from './head.js';

const apps: TuiApp[] = [];
/** A red rectangle, and a drawing of 4 by 2 cells full of it. */
let red: ReactNode, drawing: ReactNode;

beforeAll(async () => {
    initUi({ heads: tuiHead });
    await loadRasterizer();
    red = <s.Rect width="100%" height="100%" fill="#ff0000"/>;
    drawing = <m.Svg width={40} height={40}>{red}</m.Svg>;
});

afterEach(() => {
    for (const app of apps.splice(0))
        app.exit();
});


describe('m.Svg as images of the kitty graphics protocol', () => {
    test('the first frame sends the strips that have pictures, and an unchanged frame sends nothing', async () => {
        const t = await render(<Box style={{ paddingTop: 100 }}>{drawing}</Box>);
        const [image, ...others] = readImages(t.output);
        expect(others).toEqual([]);
        // Rows 5 and 6 are in the second strip, rows 4 to 7
        expect(image.keys).toMatchObject({ a: 'T', f: '32', o: 'z', q: '2', p: '1', s: '50', v: '40', c: '10', r: '4',
                                           C: '1', z: '-1', at: '5;1' });
        expect(image.cells).toEqual(['..........', '####......', '####......', '..........']);
        expect(t.screen()).toBe('');
        expect(await getOutput(t, () => t.app.render(<Box style={{ paddingTop: 100 }}>{drawing}</Box>))).toBe('');
    });

    test('pixels are sent in chunks of 4096 bytes', async () => {
        const lines = Array.from({ length: 200 }, (_, i) =>
            <s.Path key={i} d={`M${i * 37 % 100} 0L${i * 53 % 100} 80`} stroke={`hsl(${i * 47 % 360} 90% 50%)`}/>);
        const t = await render(<m.Svg width={100} height={80}>{lines}</m.Svg>, { imagePixelsPerCell: 12 });
        const chunks = [...t.output.matchAll(/\x1b_G([^;]*);([^\x1b]*)\x1b\\/g)];
        expect(chunks.length).toBeGreaterThan(1);
        expect(chunks.map(([, keys]) => /m=(\d)/.exec(keys)![1])).toEqual([...chunks.slice(1).map(() => '1'), '0']);
        expect(chunks.slice(0, -1).every(([, , data]) => data.length === 4096)).toBe(true);
        expect(readImages(t.output)[0].keys).toMatchObject({ s: '120', v: '96', c: '10', r: '4' });
    });

    test('text over a picture stays text, with the default background', async () => {
        const t = await render(<m.Svg width={40} height={40}>{red}<s.Text y={15} fill="#1e1e1e">Hi</s.Text></m.Svg>);
        expect(t.screen()).toBe('Hi');
        // WezTerm would not draw text in the exact color of the background
        expect(t.output).toContain('\x1b[0;38;2;30;30;31mHi');
        expect(readImages(t.output)[0].cells.slice(0, 2)).toEqual(['####......', '####......']);
    });

    test('the image is transparent under a popup, and comes back when it closes', async () => {
        const popup = <Box layer="popup" style={{ left: 10, top: 0, width: 20, height: 20, backgroundColor: '#0000ff' }}>
            <Text>OK</Text>
        </Box>;
        const t = await render(<Box>{drawing}</Box>);
        const opened = await getOutput(t, () => t.app.render(<Box>{drawing}{popup}</Box>));
        expect(opened).toContain('OK');
        expect(readImages(opened).map(i => i.cells.slice(0, 2))).toEqual([['#..#......', '####......']]);
        const closed = await getOutput(t, () => t.app.render(<Box>{drawing}</Box>));
        expect(readImages(closed).map(i => i.cells.slice(0, 2))).toEqual([['####......', '####......']]);
    });

    test('a picture shows through a translucent box, also behind its text', async () => {
        const t = await render(<Box>{drawing}<Box layer="popup" style={{ left: 10, top: 0, width: 20, height: 20,
                                                                         opacity: 0.5, backgroundColor: '#0000ff' }}>
            <Text>A</Text>
        </Box></Box>);
        expect(t.screen()).toBe(' A');
        expect(readImages(t.output).map(i => i.cells.slice(0, 2))).toEqual([['####......', '####......']]);
    });

    test('a strip whose cells but not pixels change is placed again without its pixels', async () => {
        const show = (text: string) => <Box>{drawing}<Text>{text}</Text></Box>;
        const t = await render(show('one'));
        const [image] = readImages(await getOutput(t, () => t.app.render(show('two'))));
        expect(image).toMatchObject({ keys: { a: 'p', c: '10', r: '4', z: '-1', at: '1;1' }, cells: [] });
    });

    test('scrolling sends the strips that changed and deletes the one that has no picture left', async () => {
        const show = (scrollTop: number) => <Box style={{ height: 160, overflow: 'hidden' }} scrollTop={scrollTop}>
            <Box style={{ paddingTop: 80, height: 400 }}>{drawing}</Box>
        </Box>;
        const t = await render(show(0));
        const ids = readImages(t.output).map(i => i.keys.i);
        const images = readImages(await getOutput(t, () => t.app.render(show(40))));
        expect(images.map(({ keys, cells }) => [keys.a, cells])).toEqual([
            ['T', ['..........', '..........', '####......', '####......']], ['d', []]]);
        expect(images[1].keys).toMatchObject({ d: 'I', i: ids[0] });
    });

    test('exiting deletes the images, before it leaves the alternate screen', async () => {
        const t = await render(drawing);
        const [{ keys: { i } }] = readImages(t.output);
        const output = await getOutput(t, () => t.app.exit());
        expect(readImages(output).map(({ keys }) => keys)).toMatchObject([{ a: 'd', d: 'I', i }]);
        expect(output.indexOf('\x1b_G')).toBeLessThan(output.indexOf('\x1b[?1049l'));
    });

    test('resizing sends the images again', async () => {
        const t = await render(drawing);
        const output = await getOutput(t, () => t.app.resize(12, 10));
        expect(readImages(output).map(({ keys }) => [keys.a, keys.c])).toEqual([['T', '12']]);
    });

    test('strips have the aspect ratio of the terminal\'s cells, since kitty does not stretch images', async () => {
        const t = await render(drawing);
        const resize = async (width: number, height: number) =>
            readImages(await getOutput(t, () => t.app.feed(`\x1b[6;${height};${width}t`)))[0];
        const image = await resize(8, 18);
        expect(image.keys).toMatchObject({ s: '80', v: '72', c: '10', r: '4' });
        expect(image.cells).toEqual(['####......', '####......', '..........', '..........']);
        expect((await resize(20, 44)).keys).toMatchObject({ s: '50', v: '44' });
        expect((await resize(10, 20)).keys).toMatchObject({ s: '50', v: '40' });
    });

    test('the terminal\'s answer chooses the backend, unless the option `backend` does', async () => {
        const getsImages = async (answer: string, options: TuiOptions = {}) => {
            let output = '', send: (data: string) => void = () => {};
            apps.push(await renderTui(drawing, {
                columns: 10, rows: 10, ...options,
                input: { on: (_, listener) => send = listener, removeListener() {} },
                output: { write(data) {
                    output += data;
                    if (data.includes('\x1b[c'))
                        setImmediate(() => send(answer + '\x1b[?62c'));
                } },
            }));
            return output.includes('a=T');
        };
        expect(await getsImages('\x1b_Gi=1;OK\x1b\\')).toBe(true);
        expect(await getsImages('\x1b_Gi=1;ENOTSUPPORTED\x1b\\')).toBe(false);
        expect(await getsImages('')).toBe(false);
        expect(await getsImages('\x1b_Gi=1;OK\x1b\\', { backend: 'plain' })).toBe(false);
        expect(await getsImages('', { backend: 'simpleKitty' })).toBe(true);
    });
});

async function render(element: ReactNode, options: TuiOptions = {}): Promise<TestTerminal> {
    const t = await renderForTest(element, { columns: 10, rows: 10, backend: 'simpleKitty', ...options });
    apps.push(t.app);
    return t;
}

/** Gets what the app writes to the terminal because of `action`. */
async function getOutput(t: TestTerminal, action: () => void): Promise<string> {
    const { length } = t.output;
    action();
    await t.settle();
    return t.output.slice(length);
}

interface ImageCommand {
    /** The command's keys, and as `at`, the row and column that the cursor moved to before it. */
    keys: Record<string, string>;
    /** The cells of the image, row by row: '#' where its first pixel is opaque, '.' where all of the
     *  cell is transparent. */
    cells: string[];
}

/** Reads the commands of the graphics protocol, with their chunks joined. */
function readImages(output: string): ImageCommand[] {
    const images: { keys: Record<string, string>; data: string }[] = [];
    for (const [, at, keyText, data = ''] of output.matchAll(/(?:\x1b\[(\d+;\d+)H)?\x1b_G([^;\x1b]*)(?:;([^\x1b]*))?\x1b\\/g)) {
        const keys = Object.fromEntries(keyText.split(',').map(pair => pair.split('=')));
        if (keys.a)
            images.push({ keys: { ...keys, at }, data });
        else
            images.at(-1)!.data += data;
    }
    return images.map(({ keys, data }) => ({ keys, cells: data ? readCells(keys, data) : [] }));
}

function readCells({ s, v, c, r }: Record<string, string>, data: string): string[] {
    const pixels = inflateSync(Buffer.from(data, 'base64')), width = Number(s) / Number(c), height = Number(v) / Number(r);
    expect(pixels.length).toBe(Number(s) * Number(v) * 4);
    return Array.from({ length: Number(r) }, (_, y) => Array.from({ length: Number(c) }, (_, x) =>
        pixels[4 * (y * height * Number(s) + x * width) + 3] ? '#' : '.').join(''));
}
