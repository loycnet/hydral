import { useLayoutEffect, useRef, useState, type AriaAttributes, type AriaRole } from 'react';

import type { Holder } from '../holders.js';
import type { FocusHandlers, ModifierKeys, WidgetEvent, WidgetKeyEvent } from './events.js';

// What editors whose popup opens under them have in common (a Select, a ComboBox, and the date,
// time and color editors): the focus stays in the field, which passes the keys that move the
// popup's highlight to the popup, and the popup closes when the focus leaves both.

/** A key press as `FieldPopup.onKey` reads it, such as a `WidgetKeyEvent` or a DOM `KeyboardEvent`. */
export type KeyPress = Pick<WidgetKeyEvent, 'key'> & Partial<ModifierKeys>;

/** Handles a key, named as in `KeyboardEvent.key`, that a field passes to its open popup; returns
 *  true if it used the key. */
export type PopupKeyHandler = (key: string) => boolean;

/** ARIA attributes of a field's control, which `FieldPopup` gives it. */
export type ControlAria = AriaAttributes & { role?: AriaRole };

/** What `useFieldPopup` gives a field with a popup. */
export interface FieldPopup {
    /** For the `open` prop of the field's `c.Popup`. */
    readonly open: Holder<boolean>;
    /** Whether the popup can open: the field is neither read-only nor disabled. */
    readonly editable: boolean;
    /** For the field's control: the role `combobox`, `aria-haspopup`, `aria-expanded` and
     *  `aria-activedescendant`, the id of the popup's highlighted item (see `usePopupContent`). */
    readonly controlAria: ControlAria;
    /** Handles a key pressed in the field. While the popup is closed, ArrowDown (or Alt+ArrowDown)
     *  opens it. While it is open, Escape (or Alt+ArrowUp) closes it, Tab closes it and moves on,
     *  and the popup's content gets other keys (see `usePopupContent`), apart from those with
     *  Ctrl, Alt or ⌘. Returns true if the key was used, in which case the head should prevent its
     *  default action. Keys pressed inside the popup are left to it, apart from Tab. */
    onKey(e: KeyPress): boolean;
    /** Calls `onKey` for a key event that no handler prevented, and prevents it if used: for the
     *  `onKeyDown` of the field's control, or a plain widget's `onKeyDownCapture` (on its frame). */
    onKeyDown(e: KeyPress & Pick<WidgetEvent, 'defaultPrevented' | 'preventDefault'>): void;
    /** For the frame around the field, which holds the popup: `onFocus` and `onBlur`, which close
     *  the popup when the focus leaves both. */
    readonly frameEvents: Pick<FocusHandlers, 'onFocus' | 'onBlur'>;
    /** For the `c.Popup`: its `onFocus` and `onBlur`, which tell keys pressed inside it apart. */
    readonly popupEvents: Pick<FocusHandlers, 'onFocus' | 'onBlur'>;
    /** Where `usePopupContent` registers the content of the open popup. */
    readonly content: { current?: { onKey: PopupKeyHandler; setActiveId(id: string | undefined): void } };
}

/** Keeps the keys and the focus of a field whose popup opens with `dropDown.show()` (if the field
 *  is editable) and shows while `dropDown.open` holds true. `hasPopup` is the popup's kind, for
 *  `aria-haspopup`. The popup's content registers itself with `usePopupContent`. */
export function useFieldPopup(dropDown: { open: Holder<boolean>; show(): void }, isEditable: boolean,
                              hasPopup: 'listbox' | 'dialog'): FieldPopup {
    const [activeId, setActiveId] = useState<string>();
    const content = useRef<FieldPopup['content']['current']>(undefined);
    /** Whether the focus is inside the popup, where its own widgets handle keys. */
    const isFocusInPopup = useRef(false);
    /** Whether the focus left the field or the popup, and has not entered either since. */
    const isLeaving = useRef(false);
    const { open } = dropDown;
    const isOpen = open.get();
    useLayoutEffect(() => {
        // React may remove a focused popup without emitting its blur event
        if (!isOpen)
            isFocusInPopup.current = false;
    }, [isOpen]);
    const close = () => open.set(false);
    const popup: FieldPopup = {
        open,
        editable: isEditable,
        controlAria: {
            role: 'combobox', 'aria-haspopup': hasPopup, 'aria-expanded': isOpen,
            'aria-activedescendant': isOpen ? activeId : undefined,
        },
        onKey(e: KeyPress) {
            const isPlain = !e.ctrlKey && !e.altKey && !e.metaKey;
            let isUsed = true;
            if (e.key === 'Tab' && open.get()) {
                close();
                isUsed = false; // the focus moves on
            } else if (isFocusInPopup.current) {
                isUsed = false;
            } else if (!open.get()) {
                if (e.key === 'ArrowDown' && !e.ctrlKey && !e.metaKey && !e.shiftKey && isEditable)
                    dropDown.show();
                else
                    isUsed = false;
            } else if (e.key === 'Escape' && isPlain || e.key === 'ArrowUp' && e.altKey) {
                close();
            } else {
                isUsed = isPlain && !!content.current?.onKey(e.key);
            }
            return isUsed;
        },
        onKeyDown(e) {
            if (!e.defaultPrevented && popup.onKey(e))
                e.preventDefault();
        },
        frameEvents: {
            onFocus() {
                isLeaving.current = false;
            },
            onBlur() {
                // The focus may be moving into the popup (or back), whose focus event comes next
                isLeaving.current = true;
                void Promise.resolve().then(() => {
                    if (isLeaving.current && open.get())
                        close();
                });
            },
        },
        popupEvents: {
            onFocus() {
                isFocusInPopup.current = true;
            },
            onBlur() {
                isFocusInPopup.current = false;
            },
        },
        content,
    };
    content.current ??= { onKey: () => false, setActiveId };
    return popup;
}

/** Lets the content of a field's open popup handle the keys that the field passes to it (see
 *  `FieldPopup.onKey`) with `onKey`, and names its highlighted item, whose id is `activeId`, in
 *  the field's `aria-activedescendant`. */
export function usePopupContent(popup: FieldPopup, onKey: PopupKeyHandler, activeId?: string): void {
    const registered = popup.content.current;
    useLayoutEffect(() => {
        if (registered)
            registered.onKey = onKey;
    });
    useLayoutEffect(() => registered?.setActiveId(activeId), [activeId]);
    useLayoutEffect(() => () => {
        if (registered) {
            registered.onKey = () => false;
            registered.setActiveId(undefined);
        }
    }, []);
}

/** The number of rows that PageDown and PageUp move through a list in a popup. */
export const popupPageSize = 8;

/** Finds the row that a key passed to a list in a popup moves its cursor to, from row `cursor` (or
 *  from none, if it is -1) of `count`: ArrowDown and ArrowUp move one row, and PageDown and PageUp
 *  `popupPageSize` rows, stopping at the ends, so that the key is used there too, rather than
 *  scrolling the page. Returns undefined for other keys. */
export function getPopupListTarget(key: string, cursor: number, count: number): number | undefined {
    const step = listSteps[key];
    return step === undefined ? undefined : !count ? -1
        : cursor < 0 ? (step > 0 ? 0 : count - 1) : Math.max(0, Math.min(count - 1, cursor + step));
}

const listSteps: Partial<Record<string, number>> = {
    ArrowDown: 1, ArrowUp: -1, PageDown: popupPageSize, PageUp: -popupPageSize,
};
