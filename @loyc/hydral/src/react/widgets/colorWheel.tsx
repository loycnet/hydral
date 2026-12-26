import { useRef, type ReactNode } from 'react';

import { convertHslaToColor, formatColorCode, type Hsla } from '../../all-purpose/colors.js';
import { colorTranslations } from '../../language/colorTranslations.js';
import { t } from '../../language/translation.js';
import { addDefaultTranslations } from '../../language/translationMaps.js';
import { useColorEditing } from '../logic/colorEditing.js';
import type { ColorWheelProps, HeldColor } from '../contracts/contracts.js';
import { getFieldFrameProps } from '../logic/editing.js';
import type { ElementPointerEvent } from '../all-purpose/events.js';
import { reactive } from '../all-purpose/reactivity.js';
import { m, s, setRegistryDefaults } from '../framework/registry.js';
import { radialGradient } from '../logic/svgGradients.js';
import type { DrawingHandle } from '../contracts/svg.js';
import { clamp } from '../../all-purpose/numbers.js';

// `import '@loyc/hydral/react/colorWheel'` makes `e.ColorWheel` a disc drawn with `m.Svg` (a "plain"
// widget), unless a head provides one.

declare module '../framework/registry.js' {
    interface Editors {
        /** A disc that edits a color's hue (around it) and saturation (from its center out). Import
         *  `@loyc/hydral/react/colorWheel`, which provides `PlainColorWheel`, to use it.
         *  @example
         *  ```tsx demo
         *  import '@loyc/hydral/react/colorWheel';
         *
         *  const color = useHeldState('#4080c0');
         *  return <e.ColorWheel label="Color" value={color} tooltip="Its center is gray"/>;
         *  ``` */
        ColorWheel<T extends HeldColor = string>(props: ColorWheelProps<T>): ReactNode;
    }
}

/** A ColorWheel made of an `m.Svg`: wedges of the hues at the color's lightness (red at the top,
 *  then clockwise), under a radial gradient from the gray of that lightness at the center to
 *  transparent at the edge, and a ring at the color (none if it is blank or not a # code). Pressing
 *  and dragging previews colors, and releasing stores the last (see `useColorEditing`);
 *  ArrowLeft and ArrowRight change the hue 5 degrees, and ArrowUp and ArrowDown the saturation 5
 *  percent. Its role is `slider`, named "Hue and saturation" unless it has a label. */
export const PlainColorWheel = reactive(function PlainColorWheel<T extends HeldColor>(p: ColorWheelProps<T>) {
    const drawing = useRef<DrawingHandle>(null);
    const editing = useColorEditing(p, getColorAt, getColorForKey);
    const { h, s: saturation, l } = editing.color;
    const gray = convertHslaToColor({ h: 0, s: 0, l, a: 1 });
    const angle = h * Math.PI / 180, distance = saturation * radius;
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('ColorWheel', p, editing.field)}>
            <m.Svg ref={drawing} width={size} height={size} viewBox={`0 0 ${size} ${size}`}
                   role="slider" tabIndex={editing.field.editable ? 0 : undefined}
                   aria-label={editing.field.labelText ?? t('Hue and saturation')}
                   aria-valuetext={`${Math.round(h)}°, ${Math.round(saturation * 100)}%`}
                   aria-disabled={!editing.field.editable || undefined} {...editing.events}>
                {Array.from({ length: wedges }, (_, i) =>
                    <s.Path key={i} d={getWedgePath(i)}
                            fill={formatColorCode(convertHslaToColor({ h: (i + 0.5) * 360 / wedges, s: 1, l,
                                                                       a: 1 }))}/>)}
                <s.Circle cx={center} cy={center} r={radius}
                          fill={radialGradient(formatColorCode(gray), formatColorCode((gray | 0xff000000) >>> 0))}/>
                {!editing.isBlank && <s.G transform={`translate(${center + distance * Math.sin(angle)},`
                                                     + `${center - distance * Math.cos(angle)})`}>
                    <s.Circle r={6} fill="none" stroke="#000" strokeWidth={4}/>
                    <s.Circle r={6} fill="none" stroke="#fff" strokeWidth={2}/>
                </s.G>}
            </m.Svg>
        </m.FieldEditorFrame>
    );

    function getColorAt(e: ElementPointerEvent, color: Hsla): Hsla | undefined {
        const point = drawing.current?.getScreenCTM()?.inverse().transformPoint({ x: e.clientX, y: e.clientY });
        if (point) {
            const x = point.x - center, y = point.y - center;
            return { ...color, h: (Math.atan2(x, -y) * 180 / Math.PI + 360) % 360,
                     s: Math.min(1, Math.hypot(x, y) / radius) };
        }
        return undefined;
    }
    function getColorForKey(key: string, color: Hsla): Hsla | undefined {
        const [hueSteps, saturationSteps] = wheelKeySteps[key] ?? [0, 0];
        return hueSteps || saturationSteps ? {
            ...color, h: (color.h + hueSteps * 5 + 360) % 360,
            s: clamp(color.s + saturationSteps * 0.05, 0, 1),
        } : undefined;
    }
});

addDefaultTranslations(colorTranslations);
setRegistryDefaults({ e: { ColorWheel: PlainColorWheel } });

const size = 160, center = size / 2, radius = center - 8, wedges = 36;

const wheelKeySteps: Partial<Record<string, [hue: number, saturation: number]>> = {
    ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1],
};

/** Gets the path of wedge number `i` of the disc, from the top clockwise. Each overlaps the next by
 *  a degree, so that no seam shows between them. */
function getWedgePath(i: number): string {
    const [x0, y0] = getRimPoint(i * 360 / wedges), [x1, y1] = getRimPoint((i + 1) * 360 / wedges + 1);
    return `M${center} ${center}L${x0} ${y0}A${radius} ${radius} 0 0 1 ${x1} ${y1}Z`;
}

function getRimPoint(degrees: number): [number, number] {
    const angle = degrees * Math.PI / 180;
    return [+(center + radius * Math.sin(angle)).toFixed(2), +(center - radius * Math.cos(angle)).toFixed(2)];
}
