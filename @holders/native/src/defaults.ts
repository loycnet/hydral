import type { StyleSheet } from '@holders/core/css';

// The look of the React Native head: the HTML head's colors and plain style, with controls at
// least 44 pixels tall, the smallest comfortable touch target on iOS and Android. Colors come
// from custom properties, so a theme can change them all: --h-text, --h-muted, --h-line,
// --h-field, --h-accent, --h-accent-text, --h-error, --h-warning, --h-label-width (the width of
// the label column).
//
// An editor's root is its Field frame, which counts as both a `Field` and the editor's type (as
// if it had `extends: ['Field']`). The parts of a Field are `line` (the label and the control,
// side by side when the label is on the left), `label`, `control`, `frame`, `adornment` and
// `message`.

const text = 'var(--h-text, #1f2328)';
const muted = 'var(--h-muted, #656d76)';
const line = 'var(--h-line, #afb8c1)';
const field = 'var(--h-field, #ffffff)';
const accent = 'var(--h-accent, #0b63c5)';
const accentText = 'var(--h-accent-text, #ffffff)';
const error = 'var(--h-error, #c4221b)';
const warning = 'var(--h-warning, #9a6700)';
const touchSize = 44;

/** Defines the native widgets' colors, parts and touch target sizes. Themes override these rules. */
export const defaultSheet: StyleSheet = {
    'FlexRow, FlexCol': { gap: 8, color: text, fontSize: 16 },
    FlexRow: { flexDirection: 'row', alignItems: 'center' },

    Field: {
        color: text, fontSize: 16, rowGap: 2,
        '& > line': { columnGap: 8, rowGap: 2 },
        '&:label-left > line': { flexDirection: 'row', alignItems: 'center' },
        '&:label-left > line > label': { width: 'var(--h-label-width, 7.5em)' },
        '& label': { color: muted },
        '& control': { flexDirection: 'row', alignItems: 'center', columnGap: 4 },
        // Beside a label, the control takes the rest of the row (in a column, `flex` would make
        // its height 0)
        '&:label-left > line > control': { flex: '1 1 0' },
        '& frame': { flexDirection: 'row', alignItems: 'center', flex: '1 1 0', minHeight: touchSize },
        '& adornment': { color: muted, paddingLeft: 6, paddingRight: 6 },
        '& > message': { fontSize: 13, color: error },
        '&:warning > message': { color: warning },
    },

    // Editors whose control sits in a bordered frame
    'TextBox, TextArea, NumberBox, Select': {
        '& frame': { border: `1px solid ${line}`, borderRadius: 6, backgroundColor: field },
        '&:focus frame': { borderColor: accent },
        '&:invalid frame': { borderColor: error },
        '&:read-only frame, &:disabled frame': { backgroundColor: 'transparent' },
        '& input': { flex: '1 1 0', padding: '8px 10px', color: text, fontSize: 16 },
        '& placeholder': { color: muted },
    },
    NumberBox: {
        '& input': { textAlign: 'right' },
        '& unit': { paddingRight: 8, color: muted },
        '& stepper': { flexDirection: 'row', alignSelf: 'stretch' },
        '& up, & down': {
            width: touchSize, alignItems: 'center', justifyContent: 'center', borderLeft: `1px solid ${line}`,
            color: accent, fontSize: 20,
        },
        '& up:pressed, & down:pressed': { backgroundColor: line },
        '& up:disabled, & down:disabled': { color: line },
    },
    Select: {
        '& input': { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
        '& value': { flex: '1 1 0' },
        '& list': { flexShrink: 1 },
        '& arrow': { paddingLeft: 6, color: muted },
        '& .search': { margin: 4 },
        '& option': { padding: '10px 12px', minHeight: touchSize, justifyContent: 'center' },
        '& option:cursor': { backgroundColor: 'rgba(11, 99, 197, 0.12)' },
        '& option:pressed': { backgroundColor: line },
    },

    'CheckBox, Switch': {
        '& check': { flexDirection: 'row', alignItems: 'center', columnGap: 10, minHeight: touchSize },
        '& track': { backgroundColor: accent },
    },
    CheckBox: {
        '& box': {
            width: 22, height: 22, border: `2px solid ${line}`, borderRadius: 4, alignItems: 'center',
            justifyContent: 'center',
        },
        '&:checked box': { backgroundColor: accent, borderColor: accent },
        '& mark': { color: accentText, fontSize: 14, fontWeight: 700 },
        '&:disabled box': { opacity: 0.5 },
    },

    Button: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: touchSize,
        padding: '0 16px', border: `1px solid ${line}`, borderRadius: 6, backgroundColor: field, color: text,
        fontSize: 16,
        '&:pressed': { backgroundColor: line },
        '&:primary': { backgroundColor: accent, borderColor: accent, color: accentText },
        '&:disabled': { opacity: 0.5 },
    },

    Popup: {
        backgroundColor: field, border: `1px solid ${line}`, borderRadius: 8, padding: 4, color: text, fontSize: 16,
        boxShadow: '0 4px 16px rgba(0, 0, 0, 0.25)',
    },
    InfoTip: {
        width: 22, height: 22, borderRadius: 11, border: `1px solid ${muted}`, alignItems: 'center',
        justifyContent: 'center', color: muted, fontSize: 13,
        '& bubble': { maxWidth: 280, padding: 8 },
    },
};
