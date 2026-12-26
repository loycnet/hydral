import { useRef, type ReactNode } from 'react';

import type { Measurable } from '../../all-purpose/geometry.js';
import type { Codec } from '../../holders/holders.js';
import { getLanguage } from '../../language/translation.js';
import type { Message } from '../../all-purpose/validation.js';
import type { ControlAria, DateEditorProps, EditorProps, IconData } from '../contracts/contracts.js';
import { useEditorAction } from './editing.js';
import { mergeProps } from '../all-purpose/events.js';
import { useFieldPopup, type FieldPopupLogic } from './fieldPopups.js';
import { useHeldState } from '../all-purpose/hooks.js';
import { c, e, m } from '../framework/registry.js';

// What the plain editors of dates and times (`e.DateBox`, `e.TimeBox`, `e.DateTimeBox`) and
// colors (`e.ColorSelect`) have in common: an `e.TextBox` followed by buttons that open pickers in
// `c.Popup`s, whose keys the text box handles (see `useFieldPopup`). Date and time editors edit
// the holder's value through a codec.

/** What a picker does with the value of a date or time editor, of type V. */
export interface PickerLogic<V> {
    /** Gets the value stored, or undefined if it is blank. Pickers read it when they open, since
     *  the box's text may have stored a value without re-rendering the editor. */
    getValue(): V | undefined;
    /** Neither read-only nor disabled. */
    editable: boolean;
    /** An error thrown by the holder's `set` when the user chose a value. */
    error: Message | undefined;
    /** Previews a value that the user highlighted (see `EditorProps.preview`). */
    preview(value: V): void;
    /** Stores a value that the user chose. */
    choose(value: V): void;
    /** Previews the stored value again if the user highlighted another, for a picker that closes
     *  without a choice. */
    cancel(): void;
}

/** Renders a date or time editor: an `e.TextBox` that shows the holder's value, converted by
 *  `codec`, with `format`, and stores what `parse` reads from the text (or `p.blank`, for blank
 *  text), followed by `pickers` after `p.atEnd`, whose `popups` it handles keys for (see
 *  `withPopups`). Both use the user's language (`getLanguage`). */
export function renderDateEditor<T, V extends Date | number>(
    p: DateEditorProps<T>, codec: Codec<T, V>, picking: PickerLogic<V>,
    parse: (text: string, locale: string) => V | Error | undefined,
    format: (value: V, locale: string) => string, pickers: ReactNode,
    popups: readonly FieldPopupLogic[],
): ReactNode {
    const locale = getLanguage();
    return (
        <e.TextBox<T> {...withPopups(p, popups)} equals={p.equals ?? areEqual}
                      atEnd={<>{p.atEnd}{pickers}</>}
                      messages={picking.error ? [...p.messages ?? [], picking.error] : p.messages}
                      parse={(text, oldValue) => {
                          // The error for '?' shows an example of what to enter
                          const value = parse(text, locale) ?? ('blank' in p ? undefined : parse('?', locale));
                          return value === undefined ? p.blank as T
                              : value instanceof Error ? value : codec.encode(value, oldValue);
                      }}
                      stringify={value => {
                          const decoded = codec.decode(value);
                          return decoded === undefined ? '' : format(decoded, locale);
                      }}/>
    );

    /** Compares the times that values stand for, since a holder may make a new object on every
     *  read. */
    function areEqual(a: T, b: T): boolean {
        return Object.is(getNumber(a), getNumber(b));
    }
    function getNumber(value: T): number | undefined {
        const decoded = codec.decode(value);
        return decoded === undefined ? undefined : Number(decoded);
    }
}

/** Lets pickers preview and store values of an editor whose values `codec` converts to V's. */
export function usePicking<T, V>(p: EditorProps<T>, codec: Codec<T, V>): PickerLogic<V> {
    const editing = useEditorAction(p);
    const hasPreviewed = useRef(false);
    return {
        getValue: () => codec.decode(p.value.get()),
        editable: editing.editable,
        error: editing.error,
        preview(v: V) {
            hasPreviewed.current = true;
            editing.preview(codec.encode(v, p.value.get()));
        },
        choose(v: V) {
            hasPreviewed.current = false;
            editing.set(codec.encode(v, p.value.get()));
        },
        cancel() {
            if (hasPreviewed.current)
                editing.preview(p.value.get());
            hasPreviewed.current = false;
        },
    };
}

/** Makes a picker of a part of a value, such as the date of a date and time: `getPart` gets the
 *  part of a value, and `setPart` puts a part in a value (undefined if the value is blank). */
export function mapPicking<V, W>(picking: PickerLogic<V>, getPart: (value: V) => W,
                                 setPart: (part: W, value: V | undefined) => V): PickerLogic<W> {
    return {
        ...picking,
        getValue() {
            const value = picking.getValue();
            return value === undefined ? undefined : getPart(value);
        },
        preview: part => picking.preview(setPart(part, picking.getValue())),
        choose: part => picking.choose(setPart(part, picking.getValue())),
    };
}

/** Adds what a text box needs for the popups that its pickers open (see `useFieldPopup`) to its
 *  props: its frame's handlers of the focus and of keys, which go to the open popup (or to the
 *  first, which ArrowDown opens), and the ARIA attributes of its control. */
export function withPopups<P extends object>(
    p: P, popups: readonly FieldPopupLogic[],
): P & { controlAria?: ControlAria } {
    const getShown = () => popups.find(popup => popup.open.get()) ?? popups[0];
    return mergeProps(p, {
        ...popups.reduce((events, popup) => mergeProps(events, popup.frameEvents), {}),
        onKeyDownCapture: (e: Parameters<FieldPopupLogic['onKeyDown']>[0]) => getShown()?.onKeyDown(e),
        controlAria: getShown()?.controlAria,
    });
}

/** Keeps the popup of a picker (see `useFieldPopup`), whose previews end with `picking.cancel()`
 *  when it closes. */
export function usePickerPopup(picking: Pick<PickerLogic<unknown>, 'editable' | 'cancel'>,
                               hasPopup: 'listbox' | 'dialog'): FieldPopupLogic {
    const isOpen = useHeldState(false);
    const open = {
        get: isOpen.get,
        set(value: boolean) {
            if (!value)
                picking.cancel();
            isOpen.set(value);
        },
    };
    return useFieldPopup({ open, show: () => isOpen.set(true) }, picking.editable, hasPopup);
}

/** Props of `PickerButton`. */
export interface PickerButtonProps {
    /** The popup that the button opens (see `usePickerPopup`). */
    popup: FieldPopupLogic;
    /** The button's name for screen readers. */
    label: string;
    /** The icon on the button. */
    face: IconData;
    /** The picker. */
    children: ReactNode;
}

/** A button (`m.Button` with the classes `reveal` and `picker`) that opens or closes a picker in a
 *  `c.Popup` under it, for the date and time editors and a ColorSelect. It is not focusable: the
 *  text box before it has the focus, and handles the popup's keys (see `withPopups`). */
export function PickerButton(p: PickerButtonProps) {
    const anchor = useRef<Measurable>(null);
    const { open } = p.popup, isOpen = open.get();
    return (
        <>
            <m.Button class="reveal picker" ref={anchor} focusable={false} aria-label={p.label}
                      aria-haspopup={p.popup.controlAria['aria-haspopup']} aria-expanded={isOpen}
                      disabled={!p.popup.editable} onClick={() => open.set(!isOpen)}>
                <m.Icon icon={p.face}/>
            </m.Button>
            <c.Popup open={open} anchor={anchor} {...p.popup.popupEvents}>{p.children}</c.Popup>
        </>
    );
}
