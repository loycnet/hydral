import type { StyleSheet } from '@loyc/hydral/css';
import type { HeadCss } from '@loyc/hydral-html';

const text = 'var(--h-text, #1f2328)', muted = 'var(--h-muted, #656d76)', line = 'var(--h-line, #afb8c1)';
const field = 'var(--h-field, #ffffff)', error = 'var(--h-error, #c4221b)';
const accent = 'var(--h-accent, #0b63c5)', accentText = 'var(--h-accent-text, #ffffff)';

const block = {
    boxSizing: 'border-box', width: '100%', minHeight: 54, border: `1px solid ${line}`, borderRadius: 4,
    backgroundColor: field,
} as const;
const focused = { borderColor: accent, boxShadow: `0 0 0 1px ${accent}` };
const labelSize = '0.78em';

/** The style sheet of `blocksHead`. It overrides that of `htmlHead`, so it lists only what
 *  differs. It styles only widgets with the class `blocks`, which the head gives its fields and
 *  buttons, since a page can show other HTML heads too, as the manual does. */
export const blocksSheet: StyleSheet = {
    '.blocks': {
        // In `htmlHead`, the label is in the frame's border; here, the border surrounds both
        '&:label-border > control': {
            ...block, gridTemplateRows: 'auto minmax(0, 1fr) 0', padding: '6px 10px', color: text,
        },
        '&:label-border > control > label': {
            gridRow: 1, margin: 0, padding: 0, background: 'none', fontSize: labelSize, color: muted,
        },
        '&:label-border > control > value': { fontSize: labelSize, margin: 0 },
        '&:label-border > control > frame': {
            gridRow: 2, columnGap: 4, border: 'none', borderRadius: 0, backgroundColor: 'transparent',
            boxShadow: 'none',
        },
        '&:label-border > control > InfoTip': { gridRow: '1 / 3' },
        '&:label-border:focus > control': focused,
        '&:label-border:invalid > control': { borderColor: error },
        '&:label-border:read-only > control, &:label-border:disabled > control': { backgroundColor: 'transparent' },
        // An editor in another one's block, such as a unit picker
        '& adornment Field > control': { minHeight: 0, padding: 0, border: 'none' },
    },
    'TextBox.blocks, TextArea.blocks, NumberBox.blocks, Select.blocks': {
        // `fieldSizing` makes a <textarea> as tall as its text (or in older browsers, one line)
        '& input': { fieldSizing: 'content', resize: 'none' },
        '&:label-border > control > frame > input': { padding: 0, borderTop: 'none', borderBottom: 'none' },
        // With the label elsewhere, the frame is the block
        '&:not(:label-border) > control > frame': { minHeight: block.minHeight, borderRadius: block.borderRadius },
        '&:not(:label-border) > control > frame > input': { paddingLeft: 10 },
        '& adornment Field > control > frame': { minHeight: 0 },
        '&:read-only:label-border > control > label, &:disabled:label-border > control > label': { background: 'none' },
    },
    'TextArea.blocks input': { minHeight: '4.2em' },
    'SegmentedControl.blocks, ToggleButtons.blocks': {
        '& options': { flex: '1 1 auto', border: 'none' },
        '& option': { flex: '1 1 auto', padding: '3px 8px', borderRadius: 2 },
    },
    'CheckBox.blocks, Switch.blocks': {
        '& frame': { alignItems: 'stretch' },
        '& check': {
            ...block, display: 'flex', gap: 10, padding: '6px 12px', color: text, fontWeight: 600, userSelect: 'none',
        },
        '& check:focus-within': focused,
        '&:checked check': { borderColor: accent, backgroundColor: accent, color: accentText },
        '&:disabled check, &:read-only check': { opacity: 0.6, cursor: 'default' },
    },
    'CheckBox.blocks': {
        '& input': {
            appearance: 'none', width: 16, height: 16, border: '2px solid currentColor', borderRadius: 2,
            outline: 'none', flexShrink: 0,
        },
        '&:checked input': { backgroundColor: 'currentColor', boxShadow: `inset 0 0 0 2px ${accent}` },
    },
    'Switch.blocks': {
        '& input': { flexShrink: 0, borderRadius: 2, outline: 'none' },
        '& thumb': { borderRadius: 1 },
        '&:checked check input': { backgroundColor: `color-mix(in srgb, ${accentText} 45%, transparent)` },
    },
    '.blocks-slider': {
        ...block, position: 'relative', display: 'flex', overflow: 'hidden', color: text,
        backgroundImage: `linear-gradient(to right, ${accent} var(--filled), transparent var(--filled))`,
        '&:focus-within': focused,
        '& input': {
            position: 'absolute', inset: 0, width: '100%', height: '100%', margin: 0, opacity: 0, cursor: 'ew-resize',
        },
        '& .blocks-slider-text': {
            position: 'relative', flex: '1 1 auto', display: 'flex', flexDirection: 'column', justifyContent: 'center',
            alignItems: 'flex-start', padding: '6px 12px', pointerEvents: 'none', fontWeight: 600,
            // The color changes halfway, when the text crosses the end of the fill
            transition: 'color .04s .08s',
        },
        '&.filled .blocks-slider-text': { color: accentText },
        // Each line is at the right end, or if `filled`, the left. Slider adds the class `filled` when
        // the value passes 50%, and `transition` makes the browser slide the lines from one place to
        // the other. It could not do that with `alignItems`.
        '& .blocks-slider-label, & value': {
            position: 'relative', left: '100%', transform: 'translateX(-100%)',
            transition: 'left .2s ease-in-out, transform .2s ease-in-out',
        },
        '&.filled .blocks-slider-label, &.filled value': { left: 0, transform: 'translateX(0)' },
        '& value': { minWidth: 0, padding: 0, color: 'inherit', fontSize: labelSize },
        '& value Button': { pointerEvents: 'auto' }, // the × that clears the value
    },
    // Not every Button, since those inside fields are small
    'FlexRow > Button.blocks, FlexCol > Button.blocks, Grid > Button.blocks, ButtonBar > Button.blocks': {
        minHeight: 44, padding: '4px 18px', borderColor: line, fontWeight: 600,
        '&:active': { padding: '4px 18px', boxShadow: 'none', filter: 'brightness(0.85)' },
        '&:primary': { borderColor: accent },
    },
    'FlexRow > Button.blocks, FlexCol > Button.blocks, Grid > Button.blocks': { borderRadius: 4 },
};

/** Lets the invisible thumb of a Slider reach both ends of its block, so that the fill ends at the
 *  pointer. It is CSS because the style language has no pseudo-elements. */
export const sliderThumbCss: HeadCss = [900, '.blocks-slider input{-webkit-appearance:none}'
    + ['-webkit-slider-thumb', '-moz-range-thumb'].map(thumb =>
        `.blocks-slider input::${thumb}{-webkit-appearance:none;width:1px;border:none}`).join('')];
