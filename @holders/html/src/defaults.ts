import type { StyleSheet } from '@holders/core/css';

// The look of the HTML head: plain and compact, with labels on the left, thin borders, little
// rounding and no animation. Colors come from CSS variables, so a theme can change them all:
// --h-text, --h-muted, --h-line, --h-field, --h-accent, --h-accent-text, --h-error, --h-warning,
// --h-label-width (the width of the label column).

const text = 'var(--h-text, #1f2328)';
const muted = 'var(--h-muted, #656d76)';
const line = 'var(--h-line, #afb8c1)';
const field = 'var(--h-field, #ffffff)';
const accent = 'var(--h-accent, #0b63c5)';
const accentText = 'var(--h-accent-text, #ffffff)';
const error = 'var(--h-error, #c4221b)';
const warning = 'var(--h-warning, #9a6700)';
const focusRing = { '&:focus-visible': { outline: `2px solid ${accent}`, outlineOffset: 1 } };
const box = { display: 'flex', minWidth: 0, minHeight: 0, position: 'relative', boxSizing: 'border-box' } as const;

export const defaultSheet: StyleSheet = {
    'FlexRow, FlexCol': { extends: [box], gap: 8 },
    FlexRow: { flexDirection: 'row', alignItems: 'center' },
    FlexCol: { flexDirection: 'column' },

    Field: {
        display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', alignItems: 'center', columnGap: 8, rowGap: 2,
        minWidth: 0, color: text,
        '&:label-left': { gridTemplateColumns: 'var(--h-label-width, 9em) minmax(0, 1fr)' },
        '&:label-left > control, &:label-left > message': { gridColumn: 2 },
        '& > label': { color: muted },
        '&:label-none > label': {
            position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)',
            whiteSpace: 'nowrap',
        },
        '&:label-border > control > frame > label': {
            position: 'absolute', top: '-0.7em', left: 6, padding: '0 3px', fontSize: '0.8em', backgroundColor: field,
        },
        '& > control': { display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 },
        '& > control > frame': { display: 'flex', alignItems: 'center', flex: '1 1 auto', minWidth: 0,
                                 position: 'relative' },
        '& > message': { fontSize: '0.85em', color: error },
        '&:warning > message': { color: warning },
        '& adornment': { display: 'flex', alignItems: 'center', color: muted, padding: '0 4px' },
    },

    // Editors whose control sits in a bordered frame
    'TextBox, TextArea, NumberBox, Select': {
        '& > control > frame': { border: `1px solid ${line}`, borderRadius: 3, backgroundColor: field },
        '&:focus > control > frame': { borderColor: accent, boxShadow: `0 0 0 1px ${accent}` },
        '&:invalid > control > frame': { borderColor: error },
        '&:read-only > control > frame, &:disabled > control > frame': { backgroundColor: 'transparent' },
        '& input': {
            flex: '1 1 auto', minWidth: 0, padding: '4px 6px', border: 'none', outline: 'none',
            background: 'transparent', font: 'inherit', color: 'inherit',
        },
    },
    TextArea: { '&:label-left': { alignItems: 'start' }, '& input': { resize: 'vertical' } },
    NumberBox: { '& input': { textAlign: 'right' }, '& unit': { paddingRight: 6, color: muted } },
    Select: { '& input': { padding: '3px 2px', appearance: 'auto' } },

    'CheckBox, Switch, RadioGroup': {
        '& check, & option': { display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' },
        '& input': { accentColor: accent, margin: 0 },
    },
    RadioGroup: { '& options': { display: 'flex', flexWrap: 'wrap', columnGap: 16, rowGap: 4 } },
    Switch: {
        '& input': {
            extends: [focusRing], width: 30, height: 16, padding: 2, border: 'none', borderRadius: 8,
            backgroundColor: line, display: 'inline-flex', cursor: 'pointer',
        },
        '& thumb': { width: 12, height: 12, borderRadius: 6, backgroundColor: field },
        '&:checked input': { backgroundColor: accent, justifyContent: 'flex-end' },
    },
    SegmentedControl: {
        '& options': { display: 'inline-flex', border: `1px solid ${line}`, borderRadius: 3, overflow: 'hidden' },
        '& option': {
            extends: [focusRing], padding: '4px 12px', border: 'none', background: field, color: text,
            font: 'inherit', cursor: 'pointer',
        },
        '& option:not(:first-child)': { borderLeft: `1px solid ${line}` },
        '& option:checked': { backgroundColor: accent, color: accentText },
    },
    Slider: {
        '& input': { flex: '1 1 auto', minWidth: 0, accentColor: accent },
        '& value': { minWidth: '3em', textAlign: 'right', color: muted, fontVariantNumeric: 'tabular-nums' },
    },

    Button: {
        extends: [focusRing], padding: '4px 14px', border: `1px solid ${line}`, borderRadius: 3,
        backgroundColor: field, color: text, font: 'inherit', cursor: 'pointer',
        '&:hover': { borderColor: accent },
        '&:primary': { backgroundColor: accent, borderColor: accent, color: accentText },
        '&:disabled': { opacity: 0.5, cursor: 'default' },
    },

    InfoTip: {
        display: 'inline-flex', color: muted,
        '& icon': { display: 'inline-flex', cursor: 'help', borderRadius: 8, extends: [focusRing] },
        '& bubble': {
            position: 'fixed', zIndex: 1000, maxWidth: 320, padding: '6px 8px', borderRadius: 4,
            backgroundColor: '#24292f', color: '#ffffff', fontSize: '0.85em', lineHeight: 1.4,
            boxShadow: '0 2px 8px rgb(0 0 0 / 0.25)',
        },
    },

    // ---- Popups, menus, dialogs and tabs ----

    // `inset` and `margin` undo the browser's centering of popovers; placePopover sets `left`
    // and `top`
    Popup: {
        position: 'fixed', inset: 'auto', margin: 0, zIndex: 1000, padding: 4, overflow: 'auto',
        border: `1px solid ${line}`, borderRadius: 4, backgroundColor: field, color: text,
        boxShadow: '0 4px 12px rgb(0 0 0 / 0.15)',
    },
    Menu: {
        display: 'flex', flexDirection: 'column', minWidth: 160,
        '& item': {
            display: 'flex', alignItems: 'center', gap: 8, padding: '3px 10px', borderRadius: 2,
            whiteSpace: 'nowrap', cursor: 'default', outline: 'none',
        },
        '& item:focus, & item:expanded': { backgroundColor: accent, color: accentText },
        '& item:disabled': { opacity: 0.5 },
        '& check, & icon': { display: 'inline-flex', justifyContent: 'center', width: '1em' },
        '& text': { flex: '1 1 auto' },
        '& shortcut': { paddingLeft: 16, color: muted },
        '& item:focus shortcut, & item:expanded shortcut': { color: 'inherit' },
        '& separator': { height: 1, margin: '4px 6px', backgroundColor: line },
    },
    MenuButton: { '& arrow': { marginLeft: 6, fontSize: '0.8em' } },
    ContextMenu: { display: 'contents' },

    // Its parts have the padding, so that a click on the dialog itself is on its backdrop
    Modal: {
        minWidth: 280, maxWidth: 'min(640px, 100vw)', padding: 0, border: `1px solid ${line}`, borderRadius: 4,
        backgroundColor: field, color: text, boxShadow: '0 8px 24px rgb(0 0 0 / 0.25)',
        '& title': { padding: '12px 16px 0', fontSize: '1.1em', fontWeight: 600 },
        '& content': { padding: '10px 16px' },
        '& buttons': { display: 'flex', justifyContent: 'flex-end', gap: 8, padding: '4px 16px 12px' },
    },

    Tabs: { extends: [box], flexDirection: 'column', '&:vertical': { flexDirection: 'row' } },
    TabStrip: {
        display: 'flex', borderBottom: `1px solid ${line}`,
        '&:vertical': { flexDirection: 'column', borderBottom: 'none', borderRight: `1px solid ${line}` },
        '& tab': {
            extends: [focusRing], display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 12px',
            marginBottom: -1, border: 'none', borderBottom: '2px solid transparent', background: 'transparent',
            color: muted, font: 'inherit', cursor: 'pointer',
        },
        '&:vertical tab': {
            marginBottom: 0, marginRight: -1, borderBottom: 'none', borderRight: '2px solid transparent',
        },
        '& tab:hover': { color: text },
        '& tab:selected': { color: accent, borderBottomColor: accent, borderRightColor: accent },
        '& close': { padding: '0 3px', borderRadius: 3, lineHeight: 1 },
        '& close:hover': { backgroundColor: line, color: text },
    },
    TabPanels: { flex: '1 1 auto', minWidth: 0, minHeight: 0, '& panel': { extends: [focusRing], padding: 8 } },

    ButtonBar: {
        display: 'inline-flex',
        '&:vertical': { flexDirection: 'column' },
        // Neighbors overlap by their 1px borders; the hovered or focused one is drawn on top
        '& > Button': { position: 'relative', borderRadius: 0 },
        '& > Button:hover, & > Button:focus-visible': { zIndex: 1 },
        '& > Button:not(:first-child)': { marginLeft: -1 },
        '&:vertical > Button:not(:first-child)': { marginLeft: 0, marginTop: -1 },
        '& > Button:first-child': { borderRadius: '3px 0 0 3px' },
        '& > Button:last-child': { borderRadius: '0 3px 3px 0' },
        '&:vertical > Button:first-child': { borderRadius: '3px 3px 0 0' },
        '&:vertical > Button:last-child': { borderRadius: '0 0 3px 3px' },
        '& > Button:only-child': { borderRadius: 3 },
    },
};
