import type { ReactNode } from 'react';

import {
    combineDateAndTime, formatDateTime, getLocalDate, getTimeOfDay, parseTypedDateTime,
} from '../dates.js';
import type { Codec, DateTimeBoxProps } from './contracts.js';
import { DatePicker } from './dateBox.js';
import { mapPicking, renderDateEditor, usePicking } from './dateEditing.js';
import { reactive } from './reactivity.js';
import { setRegistryDefaults } from './registry.js';
import { TimePicker } from './timeBox.js';

// `import '@loyc/hydra/react/dateTimeBox'` makes `e.DateTimeBox` a DateTimeBox made of other
// widgets (a "plain" widget), unless a head provides one. It reuses the pickers of DateBox and
// TimeBox, whose modules it imports, so it also provides their plain widgets.

declare module './registry.js' {
    interface Editors {
        /** A text box for a date and time, with buttons that open a calendar and a list of times.
         *  Import `@loyc/hydra/react/dateTimeBox`, which provides `PlainDateTimeBox`, to use it. */
        DateTimeBox<T = Date>(props: DateTimeBoxProps<T>): ReactNode;
    }
}

/** A DateTimeBox made of other widgets: an `e.TextBox` that shows an instant's local date and time
 *  (see `formatDateTime`) and reads them leniently (see `parseTypedDateTime`), followed by a
 *  `DatePicker`, which keeps the time of day, and a `TimePicker`, which keeps the date (today's,
 *  if the box is blank). */
export const PlainDateTimeBox = reactive(function PlainDateTimeBox<T>(p: DateTimeBoxProps<T>) {
    const codec = p.codec ?? instantCodec as Codec<T, Date>;
    const picking = usePicking(p, codec);
    const date = mapPicking(picking, getLocalDate,
                            (day, instant) => combineDateAndTime(day, instant ? getTimeOfDay(instant) : 0));
    const time = mapPicking(picking, getTimeOfDay,
                            (timeOfDay, instant) => combineDateAndTime(getLocalDate(instant ?? new Date()), timeOfDay));
    return renderDateEditor(p, codec, picking, parseTypedDateTime,
                            (instant, locale) => formatDateTime(instant, p.precision, locale),
                            <>
                                <DatePicker picking={date}/>
                                <TimePicker picking={time} precision={p.precision} step={p.step}/>
                            </>);
});

setRegistryDefaults({ e: { DateTimeBox: PlainDateTimeBox } });

/** The codec of a DateTimeBox without a `codec`: an instant is a `Date`. */
const instantCodec: Codec<unknown, Date> = {
    decode: value => value instanceof Date ? value : undefined,
    encode: instant => instant,
};
