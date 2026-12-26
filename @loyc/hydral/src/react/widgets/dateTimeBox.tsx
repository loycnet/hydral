import type { ReactNode } from 'react';

import {
    combineDateAndTime, formatDateTime, getLocalDate, getTimeOfDay, parseDateTimeInput,
} from '../../parsing/dates.js';
import type { Codec } from '../../holders/holders.js';
import type { DateTimeBoxProps } from '../contracts/contracts.js';
import { DatePicker } from './dateBox.js';
import { mapPicking, renderDateEditor, usePickerPopup, usePicking } from '../logic/dateEditing.js';
import { reactive } from '../all-purpose/reactivity.js';
import { setRegistryDefaults } from '../framework/registry.js';
import { TimePicker } from './timeBox.js';

// `import '@loyc/hydral/react/dateTimeBox'` makes `e.DateTimeBox` a DateTimeBox made of other
// widgets (a "plain" widget), unless a head provides one. It reuses the pickers of DateBox and
// TimeBox, whose modules it imports, so it also provides their plain widgets.

declare module '../framework/registry.js' {
    interface Editors {
        /** A text box for a date and time, with buttons that open a calendar and a list of times.
         *  Import `@loyc/hydral/react/dateTimeBox`, which provides `PlainDateTimeBox`, to use it.
         *  @example
         *  ```tsx demo
         *  import '@loyc/hydral/react/dateTimeBox';
         *
         *  const start = useHeldState(new Date(2026, 11, 21, 9, 30)), stop = useHeldState<Date | undefined>(undefined);
         *  return (
         *      <c.FlexCol>
         *          <e.DateTimeBox label="Start" value={start} step={15} tooltip="In local time"/>
         *          <e.DateTimeBox label="Stop" value={stop} step={15} precision="second" blank={undefined}
         *                         placeholder="When full" tooltip="Leave it empty to fill the tank"/>
         *      </c.FlexCol>
         *  );
         *  ``` */
        DateTimeBox<T = Date>(props: DateTimeBoxProps<T>): ReactNode;
    }
}

declare module '../framework/genericEditors.js' {
    interface GenericEditors {
        /** Edits a date and time: an `e.DateTimeBox` by default. Takes `DateTimeBoxProps`.
         *  Import `@loyc/hydral/react/dateTimeBox` to use it.
         *  @example
         *  ```tsx demo
         *  import '@loyc/hydral/react/dateTimeBox';
         *
         *  const start = useHeldState(new Date(2026, 11, 21, 9, 30)), stop = useHeldState<Date | undefined>(undefined);
         *  return (
         *      <c.FlexCol>
         *          <e.DateTime label="Start" value={start} step={15} tooltip="In local time"/>
         *          <e.DateTime label="Stop" value={stop} step={15} precision="second" blank={undefined}
         *                      placeholder="When full" tooltip="Leave it empty to fill the tank"/>
         *      </c.FlexCol>
         *  );
         *  ``` */
        DateTime<T = Date>(props: DateTimeBoxProps<T>): ReactNode;
    }
}

/** A DateTimeBox made of other widgets: an `e.TextBox` that shows an instant's local date and time
 *  (see `formatDateTime`) and reads them leniently (see `parseDateTimeInput`), followed by a
 *  `DatePicker`, which keeps the time of day, and a `TimePicker`, which keeps the date (today's,
 *  if the box is blank). ArrowDown opens the calendar, where Enter stores a day and opens the
 *  list of times. */
export const PlainDateTimeBox = reactive(function PlainDateTimeBox<T>(p: DateTimeBoxProps<T>) {
    const codec = p.codec ?? instantCodec as Codec<T, Date>;
    const picking = usePicking(p, codec);
    const date = mapPicking(picking, getLocalDate,
                            (day, instant) => combineDateAndTime(day, instant ? getTimeOfDay(instant) : 0));
    const time = mapPicking(picking, getTimeOfDay,
                            (timeOfDay, instant) => combineDateAndTime(getLocalDate(instant ?? new Date()), timeOfDay));
    const datePopup = usePickerPopup(date, 'dialog'), timePopup = usePickerPopup(time, 'listbox');
    return renderDateEditor(p, codec, picking, parseDateTimeInput,
                            (instant, locale) => formatDateTime(instant, p.precision, locale),
                            <>
                                <DatePicker picking={date} popup={datePopup} next={timePopup}/>
                                <TimePicker picking={time} popup={timePopup} precision={p.precision} step={p.step}/>
                            </>,
                            [datePopup, timePopup]);
});

setRegistryDefaults({ e: { DateTimeBox: PlainDateTimeBox } });

/** The codec of a DateTimeBox without a `codec`: an instant is a `Date`. */
const instantCodec: Codec<unknown, Date> = {
    decode: value => value instanceof Date ? value : undefined,
    encode: instant => instant,
};
