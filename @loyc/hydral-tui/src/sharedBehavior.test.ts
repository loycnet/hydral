// @vitest-environment node
import { describeSharedBehavior } from '../../../test-kit/sharedBehavior.js';
import type { HostNode } from './host/nodes.js';
import { TuiSession } from './host/session.js';
import { renderForTest, type TestTerminal } from './host/testing.js';
import { tuiHead } from './widgets/head.js';

let t: TestTerminal;
describeSharedBehavior(tuiHead, {
    kind: 'tui',
    get terminal() { return t; },
    async render(element) {
        t?.app.exit();
        t = await renderForTest(element, { columns: 90, rows: 36 });
    },
    text: () => t.screen(),
    input(label) {
        const lines = t.lines();
        const { x, y, width, height } = getInput(label).getContentBox();
        return lines.slice(y, y + height).map(line => line.slice(x, x + width).trimEnd()).join('\n');
    },
    async change(label, text) {
        getInput(label).focus();
        await t.press('Ctrl+A');
        await t.paste(text);
    },
    press: (...keys) => t.press(...keys),
    async click(text) {
        const lines = t.lines();
        const y = lines.findIndex(line => line.includes(text));
        if (y < 0)
            throw new Error(`Missing ${text} in\n${t.screen()}`);
        await t.click(lines[y].indexOf(text), y);
    },
    cleanup: () => t?.app.exit(),
});

function getInput(label: string): HostNode {
    const node = t.app instanceof TuiSession && find(t.app.root);
    if (!node)
        throw new Error(`Missing input ${label} in\n${t.screen()}`);
    return node;

    function find(node: HostNode): HostNode | undefined {
        if (node.props['aria-label'] === label && node.isShown())
            return node;
        for (const child of node.children) {
            const match = find(child);
            if (match)
                return match;
        }
    }
}
