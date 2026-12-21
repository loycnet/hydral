import { useRef, useState, type ReactNode } from 'react';

import { getLanguage, t } from '../translation.js';
import type { Message } from '../validation.js';
import type { Codec, DateEditorProps, EditorProps, Measurable } from './contracts.js';
import { useEditorAction } from './editing.js';
import { c, e, m } from './registry.js';

// What the plain editors of dates and times (`e.DateBox`, `e.TimeBox`, `e.DateTimeBox`) have in
// common: an `e.TextBox` that edits the holder's value through a codec, followed by buttons that
// open pickers in `c.Popup`s.

/** What a picker does with the value of a date or time editor, of type V. */
export interface Picking<V> {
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
 *  text), followed by `pickers` after `p.atEnd`. Both use the user's language (`getLanguage`). */
export function renderDateEditor<T, V>(p: DateEditorProps<T>, codec: Codec<T, V>, picking: Picking<V>,
                                       parse: (text: string, locale: string) => V | Error | undefined,
                                       format: (value: V, locale: string) => string, pickers: ReactNode): ReactNode {
    const locale = getLanguage();
    return (
        <e.TextBox<T> {...p} atEnd={<>{p.atEnd}{pickers}</>}
                      messages={picking.error ? [...p.messages ?? [], picking.error] : p.messages}
                      parse={(text, oldValue) => {
                          const value = parse(text, locale);
                          if (value === undefined)
                              return 'blank' in p ? p.blank as T : new Error(t('Please fill this in'));
                          return value instanceof Error ? value : codec.encode(value, oldValue);
                      }}
                      stringify={value => {
                          const decoded = codec.decode(value);
                          return decoded === undefined ? '' : format(decoded, locale);
                      }}/>
    );
}

/** Lets pickers preview and store values of an editor whose values `codec` converts to V's. */
export function usePicking<T, V>(p: EditorProps<T>, codec: Codec<T, V>): Picking<V> {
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
export function mapPicking<V, W>(picking: Picking<V>, getPart: (value: V) => W,
                                 setPart: (part: W, value: V | undefined) => V): Picking<W> {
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

/** Props of `PickerButton`. */
export interface PickerButtonProps {
    picking: Pick<Picking<unknown>, 'editable' | 'cancel'>;
    /** The button's name for screen readers. */
    label: string;
    /** The text on the button. */
    face: string;
    /** Renders the picker, given a function that closes it. */
    children(close: () => void): ReactNode;
}

/** A button (`m.Button` with the classes `reveal` and `picker`) that opens a picker in a `c.Popup`
 *  under it, for the date and time editors and a ColorSelect. When the popup closes by itself (with
 *  Escape or a press outside it), the picker's previews end with `picking.cancel()`. */
export function PickerButton(p: PickerButtonProps) {
    const [isOpen, setOpen] = useState(false);
    const anchor = useRef<Measurable>(null);
    const open = {
        get: () => isOpen,
        set(value: boolean) {
            if (!value)
                p.picking.cancel();
            setOpen(value);
        },
    };
    return (
        <>
            <m.Button class="reveal picker" ref={anchor} aria-label={p.label} aria-haspopup="dialog"
                      aria-expanded={isOpen} disabled={!p.picking.editable} onClick={() => open.set(!isOpen)}>
                {p.face}
            </m.Button>
            <c.Popup open={open} anchor={anchor}>{p.children(() => setOpen(false))}</c.Popup>
        </>
    );
}
