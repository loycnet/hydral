import { useId, useState, type ReactNode } from 'react';

import { formatTime, MsPerDay, MsPerMinute, parseTimeInput } from '../../parsing/dates.js';
import { dateTranslations } from '../../language/dateTranslations.js';
import type { Codec } from '../../holders/holders.js';
import { getLanguage, t } from '../../language/translation.js';
import { addDefaultTranslations } from '../../language/translationMaps.js';
import type { TimeBoxProps } from '../contracts/contracts.js';
import { PickerButton, renderDateEditor, usePickerPopup, usePicking, type PickerLogic } from '../logic/dateEditing.js';
import { getPopupListTarget, usePopupContent, type FieldPopupLogic } from '../logic/fieldPopups.js';
import { Schedule } from '../contracts/icons.js';
import { getListOptionId } from '../logic/lists.js';
import { reactive } from '../all-purpose/reactivity.js';
import { e, setRegistryDefaults } from '../framework/registry.js';

// `import '@loyc/hydral/react/timeBox'` makes `e.TimeBox` a TimeBox made of other widgets (a "plain"
// widget), unless a head provides one.

declare module '../framework/registry.js' {
    interface Editors {
        /** A text box for a time of day, with a button that opens a list of times. Import
         *  `@loyc/hydral/react/timeBox`, which provides `PlainTimeBox`, to use it.
         *  @example
         *  ```tsx demo
         *  import '@loyc/hydral/react/timeBox';
         *
         *  const start = useHeldState(9.5 * 60 * 60 * 1000), stop = useHeldState<number | undefined>(undefined);
         *  return (
         *      <c.FlexCol>
         *          <e.TimeBox label="Start" value={start} step={15} tooltip="When the pump starts"/>
         *          <e.TimeBox label="Stop" value={stop} step={15} precision="second" blank={undefined}
         *                     placeholder="When full" tooltip="Leave it empty to fill the tank"/>
         *      </c.FlexCol>
         *  );
         *  ``` */
        TimeBox<T = number>(props: TimeBoxProps<T>): ReactNode;
    }
}

declare module '../framework/genericEditors.js' {
    interface GenericEditors {
        /** Edits a time of day: an `e.TimeBox` by default. Takes `TimeBoxProps`.
         *  Import `@loyc/hydral/react/timeBox` to use it.
         *  @example
         *  ```tsx demo
         *  import '@loyc/hydral/react/timeBox';
         *
         *  const start = useHeldState(9.5 * 60 * 60 * 1000), stop = useHeldState<number | undefined>(undefined);
         *  return (
         *      <c.FlexCol>
         *          <e.Time label="Start" value={start} step={15} tooltip="When the pump starts"/>
         *          <e.Time label="Stop" value={stop} step={15} precision="second" blank={undefined}
         *                  placeholder="When full" tooltip="Leave it empty to fill the tank"/>
         *      </c.FlexCol>
         *  );
         *  ``` */
        Time<T = number>(props: TimeBoxProps<T>): ReactNode;
    }
}

/** A TimeBox made of other widgets: an `e.TextBox` that shows the time as the user's language
 *  does (2:30 PM in American English, 14:30 in German) and reads times leniently (see
 *  `parseTimeInput`), followed by a `TimePicker`. */
export const PlainTimeBox = reactive(function PlainTimeBox<T>(p: TimeBoxProps<T>) {
    const codec = p.codec ?? timeCodec as Codec<T, number>;
    const picking = usePicking(p, codec);
    const popup = usePickerPopup(picking, 'listbox');
    return renderDateEditor(p, codec, picking, parseTimeInput, (time, locale) => formatTime(time, p.precision, locale),
                            <TimePicker picking={picking} popup={popup} precision={p.precision} step={p.step}/>,
                            [popup]);
});

addDefaultTranslations(dateTranslations);
setRegistryDefaults({ e: { TimeBox: PlainTimeBox } });

/** The codec of a TimeBox without a `codec`: a time of day is a number of milliseconds. */
const timeCodec: Codec<unknown, number> = {
    decode: value => typeof value === 'number' ? value : undefined,
    encode: time => time,
};

/** Props of `TimePicker`. */
export type TimePickerProps = Pick<TimeBoxProps, 'precision' | 'step'> & {
    picking: PickerLogic<number>;
    /** The popup of the list (see `usePickerPopup`). */
    popup: FieldPopupLogic;
};

/** A button that opens a list of the times of a day (an `e.ListBox`), every `step` minutes, in a
 *  popup, for a TimeBox (and a DateTimeBox). The list starts at the time nearest the value; the
 *  field passes it ArrowDown, ArrowUp, PageDown and PageUp, which move its cursor, previewing its
 *  time, and Enter, which chooses it, as a click does. */
export function TimePicker(p: TimePickerProps) {
    return (
        <PickerButton popup={p.popup} label={t('Choose a time')} face={Schedule}>
            <TimeList {...p}/>
        </PickerButton>
    );
}

const TimeList = reactive(function TimeList(p: TimePickerProps) {
    const locale = getLanguage();
    const listId = useId();
    const step = (p.step ?? 30) * MsPerMinute;
    const [times] = useState(() => Array.from({ length: Math.ceil(MsPerDay / step) }, (_, i) => i * step));
    const value = p.picking.getValue();
    const [cursor, setCursor] = useState(value === undefined ? 0
        : Math.min(times.length - 1, Math.round(value / step)));
    usePopupContent(p.popup, key => {
        const target = getPopupListTarget(key, cursor, times.length);
        if (target !== undefined) {
            setCursor(target);
            p.picking.preview(times[target]);
        } else if (key === 'Enter') {
            choose(times[cursor]);
        }
        return target !== undefined || key === 'Enter';
    }, getListOptionId(listId, cursor));
    return (
        <e.ListBox<number> id={listId} list={times} label={t('Choose a time')} labelPlacement="none"
                           focusable={false} cursor={{ get: () => cursor, set: setCursor }}
                           getLabel={time => formatTime(time, p.precision, locale)}
                           value={{ get: () => times[cursor], set: time => setCursor(times.indexOf(time)) }}
                           onPick={choose}/>
    );

    function choose(time: number) {
        p.picking.choose(time);
        p.popup.open.set(false);
    }
});
