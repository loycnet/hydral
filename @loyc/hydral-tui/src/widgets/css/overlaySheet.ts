import type { StyleSheet } from '@loyc/hydral/css';

import type { Palette, SharedLooks } from './defaults.js';

/** Style rules of the widgets in overlayWidgets.ts. `c` holds each palette color as
 *  `var(--h-<name>, <value>)`. */
export function makeOverlaySheet(c: Record<keyof Palette, string>, looks: SharedLooks): StyleSheet {
    const { highlight } = looks;
    return {
        // A dialog centered over the darkened page, with its title in its top border (moved up onto
        // it by a negative margin, so that the dialog is at least as wide as the title)
        Modal: {
            width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center',
            '& dialog': {
                backgroundColor: c.popup, color: c.text, border: `1px solid ${c.line}`, minWidth: 300,
                maxWidth: '100%', maxHeight: '100%',
            },
            '& title': {
                alignSelf: 'flex-start', margin: '-20px 10px 0', padding: '0 10px', backgroundColor: c.popup,
                color: c.bright, fontWeight: 'bold',
            },
            '& content': { padding: '0 10px', flexShrink: 1, overflow: 'hidden' },
            '& buttons': {
                flexDirection: 'row', justifyContent: 'flex-end', columnGap: 10, padding: '0 10px', marginTop: 20,
            },
        },

        // A menu's separators overlap the popup's border, which they join (├───┤)
        Menu: {
            minWidth: 100,
            '& item': { flexDirection: 'row', columnGap: 10, padding: '0 10px', whiteSpace: 'nowrap' },
            '& item:focus, & item:expanded': highlight,
            '& item:disabled': { color: c.muted },
            '& check': { width: 10 },
            '& text': { flexGrow: 1 },
            '& shortcut': { paddingLeft: 10, color: c.muted },
            '& item:focus shortcut, & item:expanded shortcut': { color: c.accentText },
            '& separator': { height: 1, margin: '0 -10px', backgroundColor: c.line },
        },
        'MenuButton arrow': { paddingLeft: 10 },

        // Tabs in a row over the strip's line: `Name │ Other`
        Tabs: { flex: '1 1 auto', '&:vertical': { flexDirection: 'row' } },
        TabStrip: {
            flexDirection: 'row', borderBottom: `1px solid ${c.line}`, color: c.muted,
            '&:vertical, &:vertical > tabs': { flexDirection: 'column' },
            '&:vertical': { borderBottom: 'none', borderRight: `1px solid ${c.line}` },
            '& > tabs': { flexDirection: 'row' },
            '& > adornment': { flexDirection: 'row', columnGap: 10, padding: '0 10px' },
            '& > adornment:end': { flex: '1 0 auto', justifyContent: 'flex-end' },
            '&:vertical > adornment': { flexDirection: 'column' },
            '& tab': { flexDirection: 'row', columnGap: 10, padding: '0 10px', whiteSpace: 'nowrap' },
            '& tab:hover': { color: c.text },
            '& tab:selected': { color: c.bright, textDecorationLine: 'underline' },
            '& tab:focus': highlight,
            '& divider': { color: c.line },
            '& close:hover': { color: c.bright },
        },
        TabPanels: { flex: '1 1 auto', color: c.text, '& panel': { flex: '1 1 auto', padding: '0 10px' } },

        // Buttons in a row, joined by lines: ` Save │ Open `. Between two buttons, 10px of padding,
        // 5px of margin, a 1px line and 10px of padding round to three columns. The line before a
        // focused button takes the color of its frame, whose right side takes the next line's cell
        // (S4.2): `│ Open ▏`
        ButtonBar: {
            flexDirection: 'row', alignSelf: 'flex-start',
            '&:vertical': { flexDirection: 'column' },
            '& > Button': { marginLeft: 5, borderLeft: `1px solid ${c.line}` },
            '& > Button:focus': { borderLeftColor: looks.buttonFocusRing },
            '& > Button:first-child, &:vertical > Button': { marginLeft: 0, borderLeft: 'none' },
            '&:vertical > Button': { alignSelf: 'stretch' },
        },

        ListBox: {
            '& frame': { backgroundColor: c.field },
            '&:focus frame': { backgroundColor: c.fieldFocus },
            '& list': { flex: '1 1 auto', maxHeight: 200, overflow: 'hidden' },
            '& option': { padding: '0 10px', whiteSpace: 'nowrap', textOverflow: 'ellipsis' },
            '& option:selected': highlight,
            '&:focus option:cursor': { textDecorationLine: 'underline' },
            '&:read-only option:selected, &:disabled option:selected': { backgroundColor: c.line, color: c.text },
            '& placeholder': { padding: '0 10px', color: c.muted },
        },
        // The field of a Select, which shows the chosen option and opens its drop-down
        'Select input': { flexDirection: 'row', columnGap: 10 },
        'Select text': { flex: '1 1 auto', whiteSpace: 'nowrap', textOverflow: 'ellipsis' },
        'Select arrow, ComboBox arrow': { color: c.muted },
        'Select none, Select unlisted': { fontStyle: 'italic' },
        ComboBox: { extends: ['TextBox'], '& arrow': { paddingRight: 10 } },
        // The Popup of a Select or a ComboBox. Its ListBox shrinks to fit the popup's `maxHeight`,
        // scrolling its rows.
        DropDown: {
            '& ListBox, & ListBox line, & ListBox control': { flexShrink: 1 },
            '& ListBox list': { maxHeight: 'none' },
            '& empty': { padding: '0 10px', color: c.muted },
        },
    };
}
