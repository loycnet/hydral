import type { StyleSheet } from '@loyc/hydral/css';

import type { Palette, SharedLooks } from './defaults.js';

/** Style rules of the widgets in layoutWidgets.ts. `c` holds each palette color as
 *  `var(--h-<name>, <value>)`. */
export function makeLayoutSheet(c: Record<keyof Palette, string>, looks: SharedLooks): StyleSheet {
    return {
        // SplitPane's separator: a line one cell thick, which the painter draws as │ (or ─) in its
        // background color. These rules do not name the SplitPane, which may omit its container.
        'Draggable.separator': {
            flex: '0 0 auto', alignSelf: 'stretch', zIndex: 3, backgroundColor: c.line,
            '&:horizontal': { width: 1 },
            '&:vertical': { height: 1 },
            '&:focus, &:dragging': { backgroundColor: c.accent },
        },
        SplitPane: {
            flex: '1 1 0', overflow: 'hidden', color: c.text,
            '&:horizontal': { flexDirection: 'row' },
            '&:vertical': { flexDirection: 'column' },
            '& > pane': { alignSelf: 'stretch', overflow: 'hidden' },
            '&:overlapping > pane': { backgroundColor: c.popup },
        },

        // The viewport clips the content, which is at least as big as the viewport: as wide as
        // its widest child, so that text wraps at the viewport's width but wide widgets scroll
        // Scrolling something into view shows 2 rows (and 2 columns) beyond it
        Scroller: {
            overflow: 'hidden', color: c.text, scrollPadding: '40px 20px',
            '&:fill': { flex: '1 1 0' },
            '&:fit': { flex: '0 1 auto' },
            '& > viewport': { flex: '1 1 auto', overflow: 'hidden', alignItems: 'flex-start' },
            '& > viewport > content': { flex: '1 0 auto', minWidth: '100%' },
            '&:vertical > viewport > content': { alignSelf: 'stretch' },
            '&:horizontal > viewport > content': { flex: '1 1 auto', minHeight: 0 },
            '& > adornment': { position: 'absolute', zIndex: 1 },
        },
        // A line on a background, with a thumb of blocks
        'HScrollBar, VScrollBar': {
            flexShrink: 1, color: c.muted,
            '& > track': { flex: '1 1 0', backgroundColor: c.field, color: c.line, whiteSpace: 'nowrap' },
            '& > track > thumb': { color: c.muted },
            '&:focus > track > thumb, & > track > thumb:dragging': { color: c.accent },
            '& > start-arrow:pressed, & > end-arrow:pressed': { color: c.bright },
            '&:disabled > start-arrow, &:disabled > end-arrow': { color: c.line },
        },
        HScrollBar: { flexDirection: 'row', height: 20 },
        VScrollBar: { flexDirection: 'column', width: 10 },
        // A Scroller's own scroll bars run along a whole edge
        'HScrollBar.platform': { minWidth: '100%', maxWidth: '100%', flexShrink: 0 },
        'VScrollBar.platform': { minHeight: '100%', maxHeight: '100%', flexShrink: 0 },

        // The title sits over the top border, as a Field's label does with labels in the border
        GroupBox: {
            flexDirection: 'column', gap: 8, border: `1px solid ${c.line}`, padding: '0 10px', color: c.text,
            '& > title': { position: 'absolute', top: -20, left: 0, marginLeft: 10, color: c.muted },
        },
        Expander: {
            flexDirection: 'column', color: c.text,
            '& > header': { flexDirection: 'row', columnGap: 10, alignSelf: 'flex-start' },
            '& > header > icon': { color: c.muted },
            '& > header:focus': looks.focused,
            '& > header:focus > title': { textDecorationLine: 'underline' },
            '& > content': { flexDirection: 'column', gap: 8, paddingLeft: 20 },
        },
        Separator: { flex: '0 0 1px', alignSelf: 'stretch', backgroundColor: c.line },
    };
}
