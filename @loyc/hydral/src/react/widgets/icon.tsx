import type { StyleSheet } from '../../css/types.js';
import type { IconProps } from '../contracts/contracts.js';
import { m, s } from '../framework/registry.js';
import { getClassNames } from '../framework/styling.js';

/** Draws an icon, as `m.Icon` in the heads that draw SVG (the HTML, MUI and React Native heads
 *  install it): an `m.Svg` with the class `icon`, `size` square or, by default, as the style
 *  sheet says (`iconSheet`), holding an `s.Path` per layer, filled with the color of the text
 *  (`currentColor`). A layer whose color is `'faint'` is the part `faint`, whose opacity the style
 *  sheet gives; another color is a CSS color. */
export function Icon(p: IconProps) {
    const { icon, size, ...rest } = p;
    return (
        <m.Svg {...rest} {...getIconAccessibility(p)} viewBox={icon.viewBox ?? '0 0 24 24'}
               className={getClassNames({ className: 'icon', class: getClassNames(p) })} class={undefined}
               style={size === undefined ? p.style : { width: size, height: size, ...p.style }}>
            {icon.layers.map(({ d, color }, i) => color === 'faint'
                ? <s.Path key={i} d={d} part="faint" fill="currentColor"/>
                : <s.Path key={i} d={d} fill={color ?? 'currentColor'}/>)}
        </m.Svg>
    );
}

/** Gets the accessibility props of an icon's root: an icon with an `aria-label` is an image (role
 *  `img`) of that name; others are hidden from screen readers. */
export function getIconAccessibility(p: Pick<IconProps, 'aria-label'>)
    : { role?: 'img'; 'aria-hidden': true | undefined } {
    return p['aria-label'] ? { role: 'img', 'aria-hidden': undefined } : { 'aria-hidden': true };
}

/** Rules that the heads that draw icons with `Icon` put in their default style sheets: an icon is
 *  1.25em square, about a line of text, and the opacity of a two-tone icon's faint layer is
 *  `--h-icon-faint` (0.3 by default), which themes can set on any container. */
export const iconSheet: StyleSheet = {
    'Svg.icon': { width: '1.25em', height: '1.25em', flexShrink: 0 },
    'Svg.icon faint': { opacity: 'var(--h-icon-faint, 0.3)' },
};
