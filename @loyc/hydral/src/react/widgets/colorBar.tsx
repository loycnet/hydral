import { useRef, type ReactNode } from 'react';

import type { ColorChannel } from '../../all-purpose/colors.js';
import { colorTranslations } from '../../language/colorTranslations.js';
import { addDefaultTranslations } from '../../language/translationMaps.js';
import { useColorBar } from '../logic/colorEditing.js';
import type { ColorBarProps, HeldColor } from '../contracts/contracts.js';
import { getFieldFrameProps } from '../logic/editing.js';
import { reactive } from '../all-purpose/reactivity.js';
import { m, s, setRegistryDefaults } from '../framework/registry.js';
import { linearGradient } from '../logic/svgGradients.js';
import type { DrawingHandle } from '../contracts/svg.js';

// `import '@loyc/hydral/react/colorBar'` makes `e.ColorBar` a bar drawn with `m.Svg` (a "plain"
// widget), unless a head provides one.

declare module '../framework/registry.js' {
    interface Editors {
        /** A bar that edits one channel of a color, such as its lightness. Import
         *  `@loyc/hydral/react/colorBar`, which provides `PlainColorBar`, to use it.
         *  @example
         *  ```tsx demo
         *  import '@loyc/hydral/react/colorBar';
         *
         *  const color = useHeldState('#4080c0');
         *  return <e.ColorBar label="Lightness" value={color} channel="lightness" tooltip="Black to white"/>;
         *  ``` */
        ColorBar<T extends HeldColor = string>(props: ColorBarProps<T>): ReactNode;
    }
}

/** A ColorBar made of an `m.Svg`: a track filled with a gradient of the colors along it (see
 *  `useColorBar`) and a thumb at the color's value of the channel (none if the color is blank or
 *  not a # code), which pressing and dragging move. */
export const PlainColorBar = reactive(function PlainColorBar<T extends HeldColor>(p: ColorBarProps<T>) {
    const drawing = useRef<DrawingHandle>(null);
    const bar = useColorBar(p, e => {
        const point = drawing.current?.getScreenCTM()?.inverse().transformPoint({ x: e.clientX, y: e.clientY });
        return point && (point.x - inset) / length;
    });
    const [first, second, ...rest] = bar.getColors(gradientStops[p.channel]);
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('ColorBar', p, bar.field)}>
            <m.Svg ref={drawing} width={width} height={height} viewBox={`0 0 ${width} ${height}`}
                   {...bar.control} {...bar.events}>
                <s.Rect x={inset} y={4} width={length} height={height - 8} rx={3}
                        fill={linearGradient(first, second, ...rest)}/>
                {!bar.isBlank && <s.G transform={`translate(${inset + bar.fraction * length},0)`}>
                    <s.Rect x={-3} y={1} width={6} height={height - 2} rx={2} fill="none" stroke="#000"
                            strokeWidth={3}/>
                    <s.Rect x={-3} y={1} width={6} height={height - 2} rx={2} fill="none" stroke="#fff"/>
                </s.G>}
            </m.Svg>
        </m.FieldEditorFrame>
    );
});

addDefaultTranslations(colorTranslations);
setRegistryDefaults({ e: { ColorBar: PlainColorBar } });

const width = 160, height = 20, inset = 4, length = width - 2 * inset;

/** The stops that draw each channel's colors exactly: RGB changes linearly with saturation and
 *  opacity, and between hues 60 degrees apart, and between black, the full color and white. */
const gradientStops: Record<ColorChannel, number> = { hue: 7, saturation: 2, lightness: 3, opacity: 2 };
