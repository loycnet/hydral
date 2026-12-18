import { getTriangleStyle, type StyleSheet } from '@holders/core/css';
import { spanTagSheet, splitStepperShapes } from '@holders/core/react';

// The look of the HTML head: plain and compact, with labels on the left, thin borders, little
// rounding and no animation. Colors come from CSS variables, so a theme can change them all:
// --h-text, --h-muted, --h-line, --h-field, --h-accent, --h-accent-text, --h-error, --h-warning,
// --h-label-width (the width of the label column), and --h-face, --h-highlight and --h-shadow,
// which give the stepper and the scroll bar arrows an understated raised look.

const text = 'var(--h-text, #1f2328)';
const muted = 'var(--h-muted, #656d76)';
const line = 'var(--h-line, #afb8c1)';
const field = 'var(--h-field, #ffffff)';
const accent = 'var(--h-accent, #0b63c5)';
const accentText = 'var(--h-accent-text, #ffffff)';
const error = 'var(--h-error, #c4221b)';
const warning = 'var(--h-warning, #9a6700)';
const face = 'var(--h-face, #e8ebef)';
const highlight = 'var(--h-highlight, #ffffff)';
const shadow = 'var(--h-shadow, #8c959f)';
/** A raised box: lit from the upper left, and sunken while pressed */
const raised = {
    backgroundColor: face, border: '1px solid', borderColor: `${highlight} ${shadow} ${shadow} ${highlight}`,
    '&:active': { borderColor: `${shadow} ${highlight} ${highlight} ${shadow}` },
};
const focusRing = { '&:focus-visible': { outline: `2px solid ${accent}`, outlineOffset: 1 } };
const box = { display: 'flex', minWidth: 0, minHeight: 0, position: 'relative', boxSizing: 'border-box' } as const;
const barThickness = 20; // of HScrollBar and VScrollBar
// With `labelPlacement="border"`, the label sits in `notch`, above the control (see Field). On
// editors whose control sits in a bordered frame, the `edge`s on either side of the label draw
// the top of the frame's border through the label's middle (each is the lower half of its
// `edgeStart` or `edgeEnd`). They stay in the layout, so the frame moves down to make room for a
// bigger label.
const labelOnBorder = {
    '&:label-border notch > label': {
        padding: '0 3px', background: `linear-gradient(transparent 50%, ${field} 0)`,
    },
    '&:label-border notch > edgeStart, &:label-border notch > edgeEnd': {
        display: 'flex', flexDirection: 'column', justifyContent: 'flex-end',
    },
    '&:label-border notch > edgeStart': { width: 6 },
    '&:label-border notch > edgeEnd': { flex: '1 1 0' },
    '&:label-border notch edge': { height: '50%', borderTop: `1px solid ${line}`, backgroundColor: field },
    '&:label-border edgeStart > edge': { borderLeft: `1px solid ${line}`, borderTopLeftRadius: 3 },
    '&:label-border edgeEnd > edge': { borderRight: `1px solid ${line}`, borderTopRightRadius: 3 },
    // The frame slides under the lower half of the label (at least 0.3em tall), so that the
    // value isn't far below the label
    '&:label-border > control > frame': {
        marginTop: '-0.3em', borderTop: 'none', borderTopLeftRadius: 0, borderTopRightRadius: 0,
    },
    // Focus thickens the border outward, as the box shadow does without a notch: a box shadow
    // here would also mark the sides with no border (clipping it leaves faint lines where the
    // notch ends at a fractional position)
    '&:focus:label-border notch edge': { borderColor: accent, borderTopWidth: 2 },
    '&:focus:label-border edgeStart > edge': { borderLeftWidth: 2, marginLeft: -1 },
    '&:focus:label-border edgeEnd > edge': { borderRightWidth: 2, marginRight: -1 },
    '&:focus:label-border > control > frame': {
        boxShadow: 'none', borderWidth: '0 2px 2px', margin: '-0.3em -1px -1px',
    },
    '&:invalid:label-border notch edge': { borderColor: error },
    // Like the frame, the label's background and the edges are transparent when read-only
    '&:read-only:label-border notch > label, &:disabled:label-border notch > label': { background: 'none' },
    '&:read-only:label-border notch edge, &:disabled:label-border notch edge': { backgroundColor: 'transparent' },
} as const;

export const defaultSheet: StyleSheet = {
    ...spanTagSheet,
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
        '& > control': { display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 },
        '& > control > frame': { display: 'flex', alignItems: 'center', flex: '1 1 auto', minWidth: 0,
                                 position: 'relative' },
        // The notch is above the frame, and the InfoTip beside the frame
        '&:label-border > control': { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', rowGap: 0 },
        '&:label-border > control > notch': { gridColumn: 1, gridRow: 1, display: 'flex', zIndex: 1 },
        '&:label-border notch > label': { fontSize: '0.88em' },
        '&:label-border > control > frame': { gridColumn: 1, gridRow: 2 },
        '&:label-border > control > InfoTip': { gridColumn: 2, gridRow: 2 },
        '& > message': { fontSize: '0.85em', color: error },
        '&:warning > message': { color: warning },
        '& adornment': { display: 'flex', alignItems: 'center', color: muted, padding: '0 4px' },
    },

    // Editors whose control sits in a bordered frame
    'TextBox, TextArea, NumberBox, Select': {
        ...labelOnBorder,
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
    NumberBox: {
        '& input': { textAlign: 'right' }, '& unit': { paddingRight: 6, color: muted },
        '& > control > frame': { overflow: 'hidden' }, // so that the stepper follows its rounded corners
        // The stepper is about 1.5 times as wide as the frame is tall (`aspectRatio` would not
        // turn the stretched height into a width)
        '& stepper': {
            position: 'relative', flex: 'none', alignSelf: 'stretch', width: '2.6em', borderLeft: `1px solid ${line}`,
        },
        // Each button covers the stepper, clipped to its triangle, which the browser then hit-tests
        '& stepper > up, & stepper > down': {
            position: 'absolute', inset: 0, padding: 0, border: 'none', background: 'none', cursor: 'pointer',
        },
        '& stepper > up': { clipPath: splitStepperShapes.up.clipPath },
        '& stepper > down': { clipPath: splitStepperShapes.down.clipPath },
        '& stepper face': { color: face },
        '& stepper highlight, & stepper up:active shadow, & stepper down:active shadow': { color: highlight },
        '& stepper shadow, & stepper up:active highlight, & stepper down:active highlight': { color: shadow },
        '& stepper glyph': { color: text },
        '& stepper up:hover glyph, & stepper down:hover glyph': { color: accent },
        // Not editable: flat, with a faint glyph
        '&:read-only stepper, &:disabled stepper': {
            '& face, & highlight, & shadow': { color: 'transparent' }, '& glyph': { color: line },
        },
    },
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

    // ---- Layout widgets: Draggable, SplitPane, Scroller and its scroll bars, GroupBox, Expander,
    // Separator. Like other boxes, they are flex columns that may shrink to nothing, and the ones
    // that fill space do so with `flex`.
    Draggable: { extends: [box], flexDirection: 'column', touchAction: 'none', userSelect: 'none' },
    // SplitPane's separator: a thin line in a wider strip that overlaps the panes' edges, so that
    // it is easy to grab but takes 1px of space. Its rules do not mention the SplitPane, which
    // may omit its container (`noContainer`).
    'Draggable.h-separator': {
        flex: '0 0 auto', alignSelf: 'stretch', zIndex: 3, outline: 'none',
        backgroundImage: `linear-gradient(${line}, ${line})`,
        backgroundRepeat: 'no-repeat', backgroundPosition: 'center',
        '&:hover, &:focus-visible, &:dragging': { backgroundImage: `linear-gradient(${accent}, ${accent})` },
        '&:horizontal': { width: 7, margin: '0 -3px', cursor: 'col-resize', backgroundSize: '1px 100%' },
        '&:vertical': { height: 7, margin: '-3px 0', cursor: 'row-resize', backgroundSize: '100% 1px' },
        '&:horizontal:hover, &:horizontal:focus-visible, &:horizontal:dragging': { backgroundSize: '3px 100%' },
        '&:vertical:hover, &:vertical:focus-visible, &:vertical:dragging': { backgroundSize: '100% 3px' },
    },
    SplitPane: {
        extends: [box], flex: '1 1 0', overflow: 'hidden',
        '&:horizontal': { flexDirection: 'row' },
        '&:vertical': { flexDirection: 'column' },
        '&:overlapping > pane': { backgroundColor: field },
        '&:overlapping > pane:not(:covered)': { boxShadow: '0 0 12px rgb(0 0 0 / 0.2)' },
    },
    // These panes also appear without a SplitPane container when `noContainer` is true.
    'split-pane': { extends: [box], flexDirection: 'column', alignSelf: 'stretch', overflow: 'hidden' },
    Scroller: {
        extends: [box], flexDirection: 'column', overflow: 'hidden',
        '&:fill': { flex: '1 1 0' },
        '&:fit': { flex: '0 1 auto' },
        '& > viewport': {
            extends: [box], flexDirection: 'column', flex: '1 1 auto', overflow: 'auto',
            overscrollBehavior: 'contain', scrollbarGutter: 'stable',
        },
        '&:hidden-scrollbars > viewport': { scrollbarWidth: 'none' },
        // `fit-content` lets text wrap, yet grows to fit content that cannot wrap, so that the
        // padding (the adornments' scroll room) follows the content on every side
        '& > viewport > content': {
            extends: [box], flexDirection: 'column', flex: '1 0 auto', width: 'fit-content', minWidth: '100%',
        },
        // An adornment shrinks to fit the room left along its edge (its inline maxWidth and
        // maxHeight): a VScrollBar as a flex item, an HScrollBar through its maxWidth
        '& > adornment': { extends: [box], flexDirection: 'column', position: 'absolute', zIndex: 1 },
    },
    // The track is as long as the CSS variable, which comes from computeScrollBarLength unless a
    // theme overrides it, and shrinks when the bar does. The arrows hit-test as squares as thick
    // as the bar, but draw only their glyphs.
    'HScrollBar, VScrollBar': {
        extends: [box], maxWidth: '100%',
        '& > track': {
            extends: [box], flex: '1 1 0', backgroundColor: field, border: `1px solid ${line}`, borderRadius: 3,
        },
        '& > track > thumb': { position: 'absolute', backgroundColor: line, borderRadius: 2 },
        '& > track > thumb:hover, & > track > thumb:dragging': { backgroundColor: muted },
        '&:disabled > track > thumb': { visibility: 'hidden' },
        '& > start-arrow, & > end-arrow': {
            extends: [box, raised], flex: 'none', width: barThickness, height: barThickness, alignItems: 'center',
            justifyContent: 'center', color: muted,
        },
        '& > start-arrow:hover, & > end-arrow:hover': { color: text },
        '&:disabled > start-arrow, &:disabled > end-arrow': { opacity: 0.4 },
    },
    HScrollBar: {
        flexDirection: 'row', width: `calc(var(--h-scrollbar-length) + ${2 * barThickness}px)`, height: barThickness,
        '& > track > thumb': { top: 1, bottom: 1 },
        '& > start-arrow': { borderRadius: '3px 0 0 3px' }, '& > end-arrow': { borderRadius: '0 3px 3px 0' },
        '& > start-arrow > glyph': getTriangleStyle('left', 'currentColor'),
        '& > end-arrow > glyph': getTriangleStyle('right', 'currentColor'),
    },
    VScrollBar: {
        flexDirection: 'column', width: barThickness, height: `calc(var(--h-scrollbar-length) + ${2 * barThickness}px)`,
        '& > track > thumb': { left: 1, right: 1 },
        '& > start-arrow': { borderRadius: '3px 3px 0 0' }, '& > end-arrow': { borderRadius: '0 0 3px 3px' },
        '& > start-arrow > glyph': getTriangleStyle('up', 'currentColor'),
        '& > end-arrow > glyph': getTriangleStyle('down', 'currentColor'),
    },
    GroupBox: {
        extends: [box], flexDirection: 'column', gap: 8, margin: 0, padding: '4px 10px 10px',
        border: `1px solid ${line}`, borderRadius: 3, color: text,
        '& > title': { padding: '0 4px', color: muted },
    },
    Expander: {
        extends: [box], flexDirection: 'column', color: text,
        '& > header': {
            extends: [focusRing], display: 'flex', alignItems: 'center', gap: 4, padding: '2px 0', border: 'none',
            background: 'none', color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer', flexShrink: 0,
        },
        '& > header > icon': { display: 'inline-flex', color: muted },
        '&:open > header > icon': { transform: 'rotate(90deg)' },
        '& > content': { extends: [box], flexDirection: 'column', flex: '1 1 auto', gap: 8, padding: '4px 0 0 20px' },
    },
    Separator: { flex: '0 0 1px', alignSelf: 'stretch', minWidth: 1, minHeight: 1, backgroundColor: line },

    // ---- Lists, searchable selects, combo boxes and multiple choices ----

    ListBox: {
        ...labelOnBorder,
        '&:label-left': { alignItems: 'start' },
        '& > control > frame': {
            alignItems: 'stretch', border: `1px solid ${line}`, borderRadius: 3, backgroundColor: field,
        },
        '&:focus > control > frame': { borderColor: accent, boxShadow: `0 0 0 1px ${accent}` },
        '&:invalid > control > frame': { borderColor: error },
        '& list': { flex: '1 1 auto', minWidth: 0, maxHeight: '16em', overflowY: 'auto', outline: 'none' },
        '& option': { padding: '2px 8px', cursor: 'default', userSelect: 'none' },
        '& option:hover': { backgroundColor: 'rgb(0 0 0 / 0.06)' },
        '& option:selected': { backgroundColor: accent, color: accentText },
        '&:focus option:cursor': { outline: '1px dotted currentColor', outlineOffset: -2 },
        '&:read-only option:selected, &:disabled option:selected': { backgroundColor: line, color: text },
        '& placeholder': { padding: '2px 8px', color: muted },
    },
    ComboBox: {
        extends: ['TextBox'],
        '& arrow': {
            alignSelf: 'stretch', padding: '0 6px', border: 'none', background: 'transparent', color: muted,
            font: 'inherit', fontSize: '0.8em', cursor: 'pointer',
        },
    },
    // The button of a DropDownSelect
    'Select picker': {
        display: 'flex', alignItems: 'center', gap: 6, padding: '4px 6px', appearance: 'none', textAlign: 'left',
        cursor: 'pointer', minHeight: '1.9em',
    },
    'Select picker text': { flex: '1 1 auto', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
    'Select picker arrow': { color: muted, fontSize: '0.8em' },
    // The Popup of a DropDownSelect or a ComboBox. Its ListBox shrinks to fit the popup's
    // `maxHeight`, scrolling its rows.
    DropDown: {
        display: 'flex', flexDirection: 'column', gap: 4, overflow: 'hidden',
        '& > *': { flexShrink: 0 },
        '& > ListBox': {
            display: 'flex', flexDirection: 'column', alignItems: 'stretch', flex: '0 1 auto', minHeight: 0,
        },
        '& > ListBox > control': { flex: '0 1 auto', minHeight: 0, alignItems: 'stretch' },
        '& > ListBox > control > frame': { minHeight: 0, border: 'none', boxShadow: 'none' },
        '& > ListBox list': { maxHeight: 'none' },
        '& none, & unlisted': { fontStyle: 'italic' },
        '& empty': { padding: '2px 8px', color: muted },
    },
    ToggleButtons: { extends: ['SegmentedControl'] },
    CheckBoxGroup: { extends: ['RadioGroup'] },
};
