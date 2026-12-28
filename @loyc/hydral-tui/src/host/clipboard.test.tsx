// @vitest-environment node
import { copyToClipboard, getClipboardText } from '@loyc/hydral';
import { initUi } from '@loyc/hydral/react';
import { expect, test } from 'vitest';

import { tuiHead } from '../widgets/head.js';
import { Text } from './components.js';
import { renderForTest } from './testing.js';

// This test has a file of its own because it counts the sessions that run in the process

test('T105 copyToClipboard copies to the only terminal, but not if the process serves several', async () => {
    initUi({ heads: tuiHead });
    const osc52 = `\x1b]52;c;${btoa('Lerna')}`;
    const first = await renderForTest(<Text>1</Text>), second = await renderForTest(<Text>2</Text>);
    await copyToClipboard('Lerna');
    await first.settle();
    expect(first.output + second.output).not.toContain(osc52);
    expect(await getClipboardText()).toBeUndefined();

    second.app.exit();
    await second.app.exited;
    await copyToClipboard('Lerna');
    await first.settle();
    expect(first.output).toContain(osc52);
    expect(second.output).not.toContain(osc52);
});
