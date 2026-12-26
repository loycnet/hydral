import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

import { t } from '../../language/translation.js';
import type {
    MessageBoxContent, MessageBoxFunc, MessageBoxProps, MessageBoxProviderProps, MessageBoxTarget, ModalButton,
} from '../contracts/contracts.js';
import { reactive } from '../all-purpose/reactivity.js';
import { c } from '../framework/registry.js';

// A message box that code can show from anywhere, built on `c.Modal`, and questions built on
// it. Both are head-neutral.

/** A button of a question asked by `showQuestion`. */
export interface QuestionButton<V extends string = string>
    extends Pick<ModalButton, 'label' | 'className' | 'style' | 'tooltip'> {
    /** What `showQuestion` returns when the user clicks the button; its index by default. */
    value?: V;
}

/** Shows messages in a `c.Modal` when code calls the `MessageBoxFunc` that it puts in `show`
 *  while it is mounted. For app-wide use without managing a ref, prefer `MessageBoxProvider` and
 *  `useMessageBox()`. A message without buttons closes when the user presses Escape or clicks
 *  outside it. For example:
 *
 *      const showMsg = useRef<MessageBoxFunc>(undefined);
 *      return <>
 *          <m.Button onClick={() => showMsg.current?.('You clicked it!', 2000)}>Click me</m.Button>
 *          <MessageBox show={showMsg}/>
 *      </>;
 */
export const MessageBox = reactive(function MessageBox(p: MessageBoxProps) {
    const [message, setMessage] = useState<MessageBoxContent>();
    const [messageId, setMessageId] = useState(0);
    const shown = useRef<{ resolve(): void; timer?: ReturnType<typeof setTimeout> }>(undefined);
    useLayoutEffect(() => {
        const show: MessageBoxFunc = (msg, timeout) => {
            replaceMessage(msg === undefined ? undefined : isMessageBoxContent(msg) ? msg : { detail: msg });
            return msg === undefined ? Promise.resolve() : new Promise<void>(resolve => {
                const timer = timeout && timeout > 0 ? setTimeout(() => replaceMessage(undefined), timeout) : undefined;
                shown.current = { resolve, timer };
            });
        };
        p.show.current = show;
        return () => {
            if (p.show.current === show)
                p.show.current = undefined;
        };
    }, [p.show]);
    useLayoutEffect(() => resolveMessage, []);
    const Detail = message?.detail;
    const open = {
        get: () => message !== undefined,
        set(isOpen: boolean) {
            if (!isOpen)
                replaceMessage(undefined);
        },
    };
    return (
        <c.Modal key={messageId} open={open} title={message?.title} buttons={message?.buttons}
                 closeOnBackdropClick={!message?.buttons?.length} className={p.className} class={p.class}
                 style={p.style} id={p.id}>
            {typeof Detail === 'function' ? <Detail/> : Detail}
        </c.Modal>
    );

    /** Resolves the promise of the message shown, if any, and shows the next one. */
    function replaceMessage(next: MessageBoxContent | undefined) {
        resolveMessage();
        setMessage(next);
        // A replacement starts fresh, including component state and the default button's focus.
        setMessageId(id => id + 1);
    }

    /** Settles the active message and cancels its timeout, including during unmount. */
    function resolveMessage() {
        const previous = shown.current;
        shown.current = undefined;
        if (previous) {
            clearTimeout(previous.timer);
            previous.resolve();
        }
    }
});

const MessageBoxContext = createContext<MessageBoxFunc | undefined>(undefined);

/** Mounts a `MessageBox` and provides its `MessageBoxFunc` to descendants through
 *  `useMessageBox()`. */
export function MessageBoxProvider({ children, ...boxProps }: MessageBoxProviderProps) {
    const ref = useRef<MessageBoxFunc>(undefined);
    const show = useCallback<MessageBoxFunc>((msg, timeout) => {
        if (!ref.current)
            throw new Error('MessageBoxProvider: no MessageBox is mounted');
        return ref.current(msg, timeout);
    }, []);
    return (
        <MessageBoxContext.Provider value={show}>
            {children}
            <MessageBox {...boxProps} show={ref}/>
        </MessageBoxContext.Provider>
    );
}

/** Returns the `MessageBoxFunc` from the nearest `MessageBoxProvider`. Throws if none is mounted
 *  above. */
export function useMessageBox(): MessageBoxFunc {
    const show = useContext(MessageBoxContext);
    if (!show)
        throw new Error('useMessageBox: wrap this component in a <MessageBoxProvider>');
    return show;
}

/** Asks a question in a MessageBox with a title, a detail and a row of buttons. Returns the
 *  `value` of the button that the user clicked (or its index, if it has no value), or undefined
 *  if the user closed the box in another way, such as with Escape. `defaultButton`, the index or
 *  `value` of a button, picks the button that has the focus, so Enter clicks it. When every
 *  button has a value, the result's type is the union of the values. */
export function showQuestion<V extends string>(show: MessageBoxTarget, title: ReactNode, detail: ReactNode,
                                               buttons: ReadonlyArray<QuestionButton<V> & { value: V }>,
                                               defaultButton?: V | number): Promise<V | undefined>;
export function showQuestion(show: MessageBoxTarget, title: ReactNode, detail: ReactNode,
                             buttons: readonly QuestionButton[], defaultButton?: string | number)
    : Promise<string | number | undefined>;
export async function showQuestion(show: MessageBoxTarget, title: ReactNode, detail: ReactNode,
                                   buttons: readonly QuestionButton[], defaultButton: string | number = 0)
    : Promise<string | number | undefined> {
    const defaultIndex = typeof defaultButton === 'number' ? defaultButton
        : buttons.findIndex(button => button.value === defaultButton);
    const showFn = typeof show === 'function' ? show : show.current;
    if (!showFn)
        throw new Error('showQuestion: no MessageBox is mounted with this `show` ref');
    let answer: string | number | undefined;
    await showFn({
        title, detail,
        buttons: buttons.map(({ value, ...button }, i) => ({
            ...button, primary: i === defaultIndex, autoFocus: i === defaultIndex,
            onClick() { answer = value ?? i; },
        })),
    });
    return answer;
}

/** Asks a question with Yes and No buttons; returns undefined if dismissed. */
export function showYesNoQuestion(show: MessageBoxTarget, title: ReactNode, detail: ReactNode,
                                  defaultButton: 'yes' | 'no' = 'yes'): Promise<'yes' | 'no' | undefined> {
    return showQuestion(show, title, detail, [{ value: 'yes', label: t('Yes') }, { value: 'no', label: t('No') }],
                        defaultButton);
}

/** Asks a question with Yes, No and Cancel buttons; returns undefined if dismissed. */
export function showYesNoCancelQuestion(show: MessageBoxTarget, title: ReactNode, detail: ReactNode,
                                        defaultButton: 'yes' | 'no' | 'cancel' = 'yes')
    : Promise<'yes' | 'no' | 'cancel' | undefined> {
    return showQuestion(show, title, detail, [
        { value: 'yes', label: t('Yes') }, { value: 'no', label: t('No') }, { value: 'cancel', label: t('Cancel') },
    ], defaultButton);
}

/** Asks a question with OK and Cancel buttons; returns undefined if dismissed. */
export function showOkCancelQuestion(show: MessageBoxTarget, title: ReactNode, detail: ReactNode,
                                     defaultButton: 'ok' | 'cancel' = 'ok'): Promise<'ok' | 'cancel' | undefined> {
    return showQuestion(show, title, detail, [{ value: 'ok', label: t('OK') }, { value: 'cancel', label: t('Cancel') }],
                        defaultButton);
}

/** Tells a `MessageBoxContent` apart from content (a React element, a string, an array...). */
function isMessageBoxContent(msg: unknown): msg is MessageBoxContent {
    return typeof msg === 'object' && msg !== null && 'detail' in msg;
}
