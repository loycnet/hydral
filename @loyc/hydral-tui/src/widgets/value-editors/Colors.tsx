// The registry entries ColorWheel and ColorBar, which the plain widgets' modules declare
import type {} from '@loyc/hydral/react/colorBar';
import type {} from '@loyc/hydral/react/colorWheel';

import { isLightColor, parseColorCode } from '@loyc/hydral';
import { type ColorBarProps, type ColorWheelProps, type HeldColor, m, reactive } from '@loyc/hydral/react';
import { getFieldFrameProps, useColorBar } from '@loyc/hydral/impl';
import { useRef, useState, type RefObject } from 'react';

import { Box, Text } from '../../host/components.js';
import { CellWidth, type HostNode } from '../../host/nodes.js';
import { useFocused, usePart } from '../css/styling.js';

// An `m.Svg` would need many cells to be precise, so the terminal has a ColorBar of
// colored cells, and a ColorWheel of two of them, which the plain ColorChoice uses instead of the
// plain ones.

/** A ColorWheel: ColorBars of hue and saturation. */
export const ColorWheel = reactive(function ColorWheel<T extends HeldColor>(p: ColorWheelProps<T>) {
    return (
        <Box>
            <ColorBar {...p} channel="hue"/>
            <ColorBar {...p} channel="saturation" autoFocus={false}/>
        </Box>
    );
});

/** A ColorBar: a part `input` (focusable, the control) holding a row of cells colored from one
 *  end of the channel to the other (see `useColorBar`), one of which shows the thumb (part
 *  `thumb`): │, or ◆ while the input has the focus, in black or white, whichever is easier to read
 *  on its cell. Clicking a cell moves the thumb there, and dragging moves it on. */
export const ColorBar = reactive(function ColorBar<T extends HeldColor>(p: ColorBarProps<T>) {
    const input = useRef<HostNode>(null);
    const [width, setWidth] = useState(0);
    const bar = useColorBar(p, e => {
        const box = input.current?.getContentBox();
        return box && (box.width > 1 ? (Math.floor(e.clientX / CellWidth) - box.x) / (box.width - 1) : 0);
    });
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('ColorBar', p, bar.field)}>
            <BarInput nodeRef={input} id={bar.field.controlId} {...bar.control} {...bar.events}
                      colors={bar.getColors(width)} autoFocus={p.autoFocus}
                      thumbAt={bar.isBlank ? -1 : Math.round(bar.fraction * Math.max(0, width - 1))}
                      onLayout={() => setWidth(input.current?.getContentBox().width ?? 0)}/>
        </m.FieldEditorFrame>
    );
});

function BarInput({ nodeRef, colors, thumbAt, ...p }: Parameters<typeof Box>[0] & {
    nodeRef: RefObject<HostNode | null>; colors: string[]; thumbAt: number;
}) {
    const [focused, focusEvents] = useFocused();
    const input = usePart('input', focused ? ['focus'] : undefined);
    const thumb = usePart('thumb');
    return (
        <Box {...p} {...focusEvents} ref={nodeRef} style={input.style}>
            <Text style={{ whiteSpace: 'nowrap' }}>
                {colors.map((color, i) => i === thumbAt
                    ? <Text key={i} style={{ ...thumb.style, backgroundColor: color,
                                             color: isLightColor(parseColorCode(color) ?? 0) ? '#000' : '#fff' }}>
                        {focused ? '◆' : '│'}
                    </Text>
                    : <Text key={i} style={{ backgroundColor: color }}> </Text>)}
            </Text>
        </Box>
    );
}
