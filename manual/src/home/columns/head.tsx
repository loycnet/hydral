import type { StyleSheet } from '@loyc/hydral/css';
import { joinClasses } from '@loyc/hydral/impl';
import { composeHeads, type FieldEditorFrameProps, type FlexProps } from '@loyc/hydral/react';
import { FieldEditorFrame as HtmlFieldEditorFrame } from '@loyc/hydral-html';
import { FlexCol as Html3dFlexCol, html3dHead } from '@loyc/hydral-html-3d';

import { AxeButton, axeSheet } from './AxeButton';

const line = 'var(--h-line, #afb8c1)';

/** The homepage's custom head: `html3dHead` with its fields side by side, as columns whose labels
 *  are on top and whose controls run from top to bottom, and with an axe for a button. */
export const columnsHead = composeHeads(html3dHead, {
    c: { FlexCol: ColumnRow },
    m: { Button: AxeButton, FieldEditorFrame: ColumnFrame },
    setUp: () => html3dHead.installTheme({ ...columnsSheet, ...axeSheet }),
});

// The classes keep the style sheet from changing the other heads' widgets on the homepage

/** Shows its fields side by side. */
function ColumnRow(p: FlexProps) {
    return <Html3dFlexCol {...p} className={joinClasses('columns', p.className)}/>;
}

/** Puts every label on top, unless it is hidden. */
function ColumnFrame(p: FieldEditorFrameProps) {
    return <HtmlFieldEditorFrame {...p} labelPlacement={p.labelPlacement === 'none' ? 'none' : 'top'}/>;
}

/** Turns the controls with `writing-mode`, which also turns the space that they take. (`rotate`
 *  would only draw them turned: they would overlap their neighbors and leave gaps.) */
const columnsSheet: StyleSheet = {
    '.columns': { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
    '.columns > Button': { flex: '0 0 auto', margin: '2px auto 0' },
    '.columns > Field': {
        display: 'flex', flexDirection: 'column', alignItems: 'center', rowGap: 3, flex: '1 1 0',
        '& > label': {
            display: 'flex', alignItems: 'center', height: '2.5em', maxWidth: '5em', textAlign: 'center',
            fontSize: '0.9em', fontWeight: 600, lineHeight: 1.15,
        },
        '& > control': { height: 152 },
        '& > control > frame': { height: '100%', writingMode: 'vertical-rl' },
        '& > value': { padding: 0 },
    },
    '.columns > Slider': {
        // So that the value is below the slider, and a bigger one is higher
        '& > value': { order: 1, minWidth: 0 },
        '& > control': { height: 130 },
        '& input': { writingMode: 'vertical-lr', direction: 'rtl', height: '100%', margin: 0 },
    },
    '.columns > TextBox input': {
        width: 'auto', height: '100%', minHeight: 0, boxSizing: 'border-box', padding: '8px 5px',
    },
    '.columns > SegmentedControl': {
        '& options': { height: '100%' },
        '& option': { flex: '1 1 auto', padding: '2px 5px', fontSize: '0.94em' },
        '& option:not(:first-child)': { borderLeft: 'none', borderTop: `1px solid ${line}` },
    },
    '.columns > Switch input': {
        width: 22, height: 48, padding: 3, borderRadius: 11, direction: 'rtl', // on is up
    },
    '.columns > Switch thumb': { width: 16, height: 16, borderRadius: 8 },
};
