import type { StyleProperties } from '../../css/types.js';

/** The built-in button color sets: MUI's, and `default`. A theme can define more. */
export type ButtonColor = 'default' | 'primary' | 'secondary' | 'error' | 'warning' | 'info' | 'success';

/** The face and text colors of the built-in sets. Primary and error follow the theme's accent and
 *  error colors; the others are MUI's. */
const builtInSets: Record<ButtonColor, readonly [face: string, text: string]> = {
    default: ['#eceff3', 'var(--h-text, #1f2328)'],
    primary: ['var(--h-accent, #0b63c5)', '#ffffff'],
    secondary: ['#9c27b0', '#ffffff'],
    error: ['var(--h-error, #c4221b)', '#ffffff'],
    warning: ['#ed6c02', '#ffffff'],
    info: ['#0288d1', '#ffffff'],
    success: ['#2e7d32', '#ffffff'],
};
const cache = new Map<string, StyleProperties>();

/** Gets the custom properties that give a button (or anything raised, such as a stepper) the
 *  colors of a set: `--h-btn-face`, `--h-btn-text`, and `--h-btn-light` and `--h-btn-dark`, the
 *  highlight and shadow of its raised look. A theme sets a set's colors with `--h-btn-<name>` (the
 *  face) and, optionally, `--h-btn-<name>-text`, `--h-btn-<name>-light` and `--h-btn-<name>-dark`;
 *  by default, the light and dark ones mix the face with white and black. So a theme can add a
 *  set just by defining `--h-btn-<name>`: an unknown set falls back to the default set's colors.
 *  The result is the same object for the same name. */
export function getButtonColorProperties(name: ButtonColor | (string & {}) = 'default'): StyleProperties {
    let properties = cache.get(name);
    if (!properties) {
        const [face, text] = Object.prototype.hasOwnProperty.call(builtInSets, name)
            ? builtInSets[name as ButtonColor] : builtInSets.default;
        cache.set(name, properties = {
            '--h-btn-face': `var(--h-btn-${name}, ${face})`,
            '--h-btn-text': `var(--h-btn-${name}-text, ${text})`,
            '--h-btn-light': `var(--h-btn-${name}-light, color-mix(in srgb, var(--h-btn-face), white 60%))`,
            '--h-btn-dark': `var(--h-btn-${name}-dark, color-mix(in srgb, var(--h-btn-face), black 35%))`,
        });
    }
    return properties;
}

/** Gets the style of something raised, such as a button or a scroll bar's arrow: the colors of a
 *  button color set (the default set's, unless the widget's `style` gives another, as
 *  `getButtonStyle` does), lit from the upper left, with the padding `[vertical, horizontal]`
 *  (each at least 1px). While pressed (the state `pressedState`, such as `active` in a browser),
 *  it is sunken: its border and an inset box shadow make 2px of shadow on the top and left and 1px
 *  on the bottom and right, and its padding moves the content 1px down and right. The border
 *  widths stay put, so that rounding them to device pixels cannot change the size. */
export function getRaisedStyle(pressedState: string, [v, h]: [number, number]): StyleProperties {
    return {
        ...getButtonColorProperties(), backgroundColor: 'var(--h-btn-face)', color: 'var(--h-btn-text)',
        borderStyle: 'solid', borderWidth: 1, padding: `${v}px ${h}px`,
        borderColor: 'var(--h-btn-light) var(--h-btn-dark) var(--h-btn-dark) var(--h-btn-light)',
        [`&:${pressedState}`]: {
            borderColor: 'var(--h-btn-dark)', boxShadow: 'inset 1px 1px var(--h-btn-dark)',
            padding: `${v + 1}px ${h - 1}px ${v - 1}px ${h + 1}px`,
        },
    };
}

/** Gets a button's `style`, preceded by the colors of its set (`color`, or `primary`; see
 *  `getButtonColorProperties`). For the default set, which the style sheet gives, it is just the
 *  `style`. The result is the same object for the same arguments. */
export function getButtonStyle(p: { color?: string; primary?: boolean; style?: StyleProperties })
    : StyleProperties | undefined {
    const color = p.color ?? (p.primary ? 'primary' : 'default');
    if (color === 'default')
        return p.style;
    const colors = getButtonColorProperties(color);
    if (!p.style)
        return colors;
    let styles = styledButtons.get(colors);
    if (!styles)
        styledButtons.set(colors, styles = new WeakMap());
    let style = styles.get(p.style);
    if (!style)
        styles.set(p.style, style = { ...colors, ...p.style });
    return style;
}

const styledButtons = new WeakMap<StyleProperties, WeakMap<StyleProperties, StyleProperties>>();
