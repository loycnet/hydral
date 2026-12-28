import { composeHeads } from '@loyc/hydral/react';
import { htmlHead } from '@loyc/hydral-html';

import { blocksSheet } from './sheet.js';
import { Button, CheckBox, FieldEditorFrame, Slider, Switch, TextBox } from './widgets.js';

/** A head whose fields are blocks: tall, square, with the label inside. It is `htmlHead` with
 *  another style sheet and a few widgets of its own. The manual's page "Building heads" is a tour
 *  of it. */
export const blocksHead = composeHeads(htmlHead, {
    e: { CheckBox, Slider, Switch, TextBox },
    m: { Button, FieldEditorFrame },
    setUp: () => htmlHead.installTheme(blocksSheet),
});
