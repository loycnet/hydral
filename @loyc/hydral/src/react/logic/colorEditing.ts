import { useEffect, useRef } from 'react';

import {
    convertColorToHsla, convertHslaToColor, formatColorCode, parseColorCode, type ColorChannel, type Hsla,
} from '../../all-purpose/colors.js';
import type { Codec } from '../../holders/holders.js';
import { t } from '../../language/translation.js';
import type { ColorBarProps, ColorEditorProps, ElementAccessibilityProps, HeldColor } from '../contracts/contracts.js';
import { useField, useTextEditing, type FieldLogic } from './editing.js';
import type { ElementEventProps, ElementPointerEvent } from '../all-purpose/events.js';

// Head-neutral behavior of the color editors' wheel and bars (`e.ColorWheel`, `e.ColorBar`), which
// heads that cannot draw them as the plain widgets do (with `m.Svg`) also use.

/** The codec of a color editor without a `codec`: it reads a # code (see `parseColorCode`) or a
 *  number (0xTTRRGGBB), and writes the type that it read, or a # code if the holder held neither
 *  (as when it held `noneValue`). */
export const colorCodec: Codec<unknown, number> = {
    decode: value => typeof value === 'number' ? value >>> 0
        : typeof value === 'string' ? parseColorCode(value) : undefined,
    encode: (color, oldValue) => typeof oldValue === 'number' ? color : formatColorCode(color),
};

/** Whether two values are the same color: equal, or # codes or numbers of the same color, such as
 *  "#F80" and 0xFF8800. */
export function isSameColor(a: unknown, b: unknown): boolean {
    const color = colorCodec.decode(a);
    return a === b || color !== undefined && color === colorCodec.decode(b);
}

/** Gets a color as CSS: a string as it is, and a number as a # code. */
export function getCssColor(color: HeldColor): string | undefined {
    return typeof color === 'number' ? formatColorCode(color) : color ?? undefined;
}

/** What `useColorEditing` gives a color wheel or bar. */
export interface ColorEditLogic {
    /** The color shown: the value previewed or stored, or `noneColor` while the value is
     *  `noneValue`; a medium gray if `isBlank`. */
    color: Hsla;
    /** The value is blank or not a # code (such as "red"), so the wheel or bar shows no thumb. */
    isBlank: boolean;
    field: FieldLogic;
    /** Handlers for the control (the focusable element): pressing the main button previews the
     *  color at the pointer, dragging previews the colors that it passes, and releasing stores the
     *  last one (see `EditorProps.preview`); Escape or a cancelled pointer cancels the drag; a key
     *  that changes the color stores the new color at once. */
    events: Pick<ElementEventProps,
        'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel' | 'onKeyDown'>;
}

/** Behavior of a color wheel or bar: `getColorAt(e, color)` gives the color at a pointer's position
 *  (or undefined, to ignore it), and `getColorForKey(key, color)` the color that a key changes the
 *  color to (or undefined, to leave the key alone). The color stays in HSL while the user edits it,
 *  so that a gray, which has no hue in RGB, keeps the hue it had. */
export function useColorEditing<T extends HeldColor>(
    p: ColorEditorProps<T>, getColorAt: (e: ElementPointerEvent, color: Hsla) => Hsla | undefined,
    getColorForKey: (key: string, color: Hsla) => Hsla | undefined): ColorEditLogic {
    const codec = p.codec ?? colorCodec as Codec<T, number>;
    // Drags and their cancellation work as in a slider, which previews through text editing
    const editing = useTextEditing(p);
    const field = useField(p, editing.error);
    const memory = useRef<{ number: number; hsla: Hsla }>(undefined);
    const drag = useRef<{ pointerId: number; cancel: () => void }>(undefined);
    if (drag.current)
        drag.current.cancel = editing.revert;
    // Closing a picker can unmount its control before the pointer is released.
    useEffect(() => () => drag.current?.cancel(), []);
    const value = editing.getShownValue();
    const number = value === p.noneValue ? colorCodec.decode(p.noneColor) : codec.decode(value);
    const color = number === undefined ? mediumGray : getHsla(number);
    return {
        color,
        isBlank: number === undefined,
        field,
        events: {
            onPointerDown(e) {
                if (field.editable && e.button === 0 && !drag.current) {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    drag.current = { pointerId: e.pointerId, cancel: editing.revert };
                    dragTo(e);
                }
            },
            onPointerMove(e) {
                if (drag.current?.pointerId === e.pointerId)
                    dragTo(e);
            },
            onPointerUp(e) {
                if (drag.current?.pointerId === e.pointerId)
                    endDrag(editing.commit);
            },
            onPointerCancel(e) {
                if (drag.current?.pointerId === e.pointerId)
                    endDrag(editing.revert);
            },
            onKeyDown(e) {
                const target = !field.editable || e.altKey || e.ctrlKey || e.metaKey ? undefined
                    : getColorForKey(e.key, color);
                if (e.key === 'Escape' && drag.current)
                    endDrag(editing.revert);
                else if (target)
                    show(target, editing.store);
                else
                    return;
                e.preventDefault();
            },
        },
    };

    /** Gets the HSL of a color number, remembering it, so that a color that the user chose keeps
     *  its hue and saturation even where RGB loses them (in a gray, black or white). */
    function getHsla(n: number): Hsla {
        let remembered = memory.current;
        if (remembered?.number !== n)
            remembered = memory.current = { number: n, hsla: convertColorToHsla(n) };
        return remembered.hsla;
    }
    function dragTo(e: ElementPointerEvent) {
        const target = getColorAt(e, color);
        if (target)
            show(target, editing.preview);
    }
    function endDrag(end: () => void) {
        if (drag.current) {
            drag.current = undefined;
            end();
        }
    }
    /** Previews or stores a color, as the type that the holder holds. */
    function show(hsla: Hsla, how: (value: T) => void) {
        const n = convertHslaToColor(hsla);
        memory.current = { number: n, hsla };
        how(codec.encode(n, p.value.get()));
    }
}

/** What `useColorBar` gives a ColorBar. */
export interface ColorBarLogic extends ColorEditLogic {
    /** Where the thumb is: the channel's value as a fraction of the bar's length (0 to 1). */
    fraction: number;
    /** Gets the colors (as CSS) at `count` evenly spaced points from the start of the bar to its
     *  end. A hue bar shows fully saturated colors of medium lightness. */
    getColors(count: number): string[];
    /** The control's role (`slider`), name (the label, or the channel's, such as "Lightness"),
     *  value (in degrees of hue, or in percent) and `tabIndex`. */
    control: Pick<ElementAccessibilityProps, 'role' | 'aria-label' | 'aria-valuemin' | 'aria-valuemax' | 'aria-valuenow'
                  | 'aria-disabled'> & { tabIndex?: 0 | -1 };
}

/** Behavior of a ColorBar: `getFractionAt(e)` gives the fraction of the bar's length at a pointer's
 *  position (clamped to 0 to 1), or undefined to ignore it. Arrow keys move the thumb 5 degrees of
 *  hue or 5 percent, and Home and End move it to the ends. */
export function useColorBar<T extends HeldColor>(p: ColorBarProps<T>,
                                                 getFractionAt: (e: ElementPointerEvent) => number | undefined)
    : ColorBarLogic {
    const channel = p.channel, max = channel === 'hue' ? 360 : 100;
    const editing = useColorEditing(p, (e, color) => {
        const fraction = getFractionAt(e);
        return fraction === undefined ? undefined : setChannel(color, channel, fraction);
    }, (key, color) => {
        const steps = barKeySteps[key];
        const fraction = key === 'Home' ? 0 : key === 'End' ? 1
            : steps && getChannel(color, channel) + steps * 5 / max;
        return fraction === undefined ? undefined : setChannel(color, channel, fraction);
    });
    const fraction = getChannel(editing.color, channel);
    return {
        ...editing,
        fraction,
        getColors(count: number) {
            const base = channel === 'hue' ? { ...editing.color, s: 1, l: 0.5 } : editing.color;
            return Array.from({ length: count }, (_, i) =>
                formatColorCode(convertHslaToColor(setChannel(base, channel, count > 1 ? i / (count - 1) : 0))));
        },
        control: {
            role: 'slider', tabIndex: editing.field.editable ? 0 : undefined,
            'aria-label': editing.field.labelText ?? getChannelName(channel), 'aria-valuemin': 0,
            'aria-valuemax': max, 'aria-valuenow': Math.round(fraction * max),
            'aria-disabled': !editing.field.editable || undefined,
        },
    };
}

const mediumGray: Hsla = { h: 0, s: 0, l: 0.5, a: 1 };

const channelKeys = { hue: 'h', saturation: 's', lightness: 'l', opacity: 'a' } as const;

const barKeySteps: Partial<Record<string, number>> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };

/** Gets a channel of a color as a fraction of its range (0 to 1). */
function getChannel(color: Hsla, channel: ColorChannel): number {
    return color[channelKeys[channel]] / (channel === 'hue' ? 360 : 1);
}

/** Sets a channel of a color to a fraction of its range, clamped to 0 to 1. */
function setChannel(color: Hsla, channel: ColorChannel, fraction: number): Hsla {
    const clamped = Math.max(0, Math.min(1, fraction));
    return { ...color, [channelKeys[channel]]: channel === 'hue' ? clamped * 360 : clamped };
}

function getChannelName(channel: ColorChannel): string {
    return channel === 'hue' ? t('Hue') : channel === 'saturation' ? t('Saturation')
        : channel === 'lightness' ? t('Lightness') : t('Opacity');
}
