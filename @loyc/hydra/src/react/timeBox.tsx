import { useState, type ReactNode } from 'react';

import { formatTime, msPerDay, msPerMinute, parseTypedTime } from '../dates.js';
import { getLanguage, t } from '../translation.js';
import type { Codec, TimeBoxProps, TimeEditorOwnProps } from './contracts.js';
import { PickerButton, renderDateEditor, usePicking, type Picking } from './dateEditing.js';
import { reactive } from './reactivity.js';
import { e, setRegistryDefaults } from './registry.js';

// `import '@loyc/hydra/react/timeBox'` makes `e.TimeBox` a TimeBox made of other widgets (a "plain"
// widget), unless a head provides one.

declare module './registry.js' {
    interface Editors {
        /** A text box for a time of day, with a button that opens a list of times. Import
         *  `@loyc/hydra/react/timeBox`, which provides `PlainTimeBox`, to use it. */
        TimeBox<T = number>(props: TimeBoxProps<T>): ReactNode;
    }
}

/** A TimeBox made of other widgets: an `e.TextBox` that shows the time as the user's language
 *  does (2:30 PM in American English, 14:30 in German) and reads times leniently (see
 *  `parseTypedTime`), followed by a `TimePicker`. */
export const PlainTimeBox = reactive(function PlainTimeBox<T>(p: TimeBoxProps<T>) {
    const codec = p.codec ?? timeCodec as Codec<T, number>;
    const picking = usePicking(p, codec);
    return renderDateEditor(p, codec, picking, parseTypedTime, (time, locale) => formatTime(time, p.precision, locale),
                            <TimePicker picking={picking} precision={p.precision} step={p.step}/>);
});

setRegistryDefaults({ e: { TimeBox: PlainTimeBox } });

/** The codec of a TimeBox without a `codec`: a time of day is a number of milliseconds. */
const timeCodec: Codec<unknown, number> = {
    decode: value => typeof value === 'number' ? value : undefined,
    encode: time => time,
};

/** A button that opens a list of the times of a day (an `e.ListBox`), every `step` minutes, in a
 *  popup, for a TimeBox (and a DateTimeBox). The list starts at the time nearest the value. */
export function TimePicker(p: { picking: Picking<number> } & TimeEditorOwnProps) {
    return (
        <PickerButton picking={p.picking} label={t('Choose a time')} face="◷">
            {close => <TimeList {...p} close={close}/>}
        </PickerButton>
    );
}

const TimeList = reactive(function TimeList(p: { picking: Picking<number>; close(): void } & TimeEditorOwnProps) {
    const locale = getLanguage();
    const step = (p.step ?? 30) * msPerMinute;
    const [times] = useState(() => Array.from({ length: Math.ceil(msPerDay / step) }, (_, i) => i * step));
    const value = p.picking.getValue();
    const [cursor, setCursor] = useState(value === undefined ? 0
        : Math.min(times.length - 1, Math.round(value / step)));
    return (
        <e.ListBox<number | undefined> options={times} label={t('Choose a time')} labelPlacement="none" autoFocus
                                       cursor={{ get: () => cursor, set: setCursor }}
                                       optionLabel={time => time === undefined ? ''
                                           : formatTime(time, p.precision, locale)}
                                       value={{
                                           get: () => value,
                                           set(time) {
                                               if (time !== undefined)
                                                   p.picking.choose(time);
                                               p.close();
                                           },
                                       }}
                                       preview={(time, isBeingSet) => {
                                           if (time !== undefined && !isBeingSet)
                                               p.picking.preview(time);
                                       }}/>
    );
});
