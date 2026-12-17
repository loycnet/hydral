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
};
