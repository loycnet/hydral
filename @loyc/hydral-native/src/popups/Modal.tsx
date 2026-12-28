import { m, type ModalProps, reactive } from '@loyc/hydral/react';
import { getNodeText } from '@loyc/hydral/impl';
import { useState } from 'react';
import { Modal as NativeModal, ScrollView, StyleSheet } from 'react-native';

import { Pressable, Text, View } from '../basics/animatable.js';
import { useWidgetStyle } from '../css/styling.js';
import { claimTap, mergeProps, useWidgetEvents } from '../hooks/events.js';

/** A modal dialog in a transparent React Native `Modal`: the part `backdrop`, which dims the
 *  screen and centers the dialog, holds the dialog (the root, with the role `dialog`), whose
 *  parts are `title`, `content` (which scrolls) and `buttons`, which holds an `m.Button` for each
 *  of the `buttons`. Android's back button closes it, as Escape does in the HTML head, and so
 *  does a press on the backdrop if `closeOnBackdropClick`. Its content is mounted only while it
 *  is shown. */
export const Modal = reactive(function Modal(p: ModalProps) {
    return p.open.get() ? <ShownModal {...p}/> : null;
});

// Renders the content only once the Modal is shown, since `autoFocus` fails before that on Android
function ShownModal(p: ModalProps) {
    const [isShown, setIsShown] = useState(false);
    return (
        <NativeModal transparent visible statusBarTranslucent navigationBarTranslucent animationType="none"
                     onShow={() => setIsShown(true)} onRequestClose={() => p.open.set(false)}>
            {isShown && <OpenModal {...p}/>}
        </NativeModal>
    );
}

function OpenModal(p: ModalProps) {
    const root = useWidgetStyle('Modal', p);
    const backdrop = root.part('backdrop'), title = root.part('title'), content = root.part('content');
    const buttons = root.part('buttons');
    const close = () => p.open.set(false);
    const events = useWidgetEvents(p);
    return (
        <View style={backdrop.view}>
            <Pressable style={StyleSheet.absoluteFill} importantForAccessibility="no"
                       onPress={claimTap(p.closeOnBackdropClick ? close : undefined)}/>
            {/* iOS cannot refer to the title, so the title's text names the dialog */}
            <View {...mergeProps(p.nativeView, events)} nativeID={p.id} role="dialog" aria-modal
                  aria-label={p.title != null ? getNodeText(p.title) : undefined} style={root.view}>
                {p.title != null && <Text style={title.text} {...title.lines}>{title.provideToText(p.title)}</Text>}
                <ScrollView contentContainerStyle={content.view} keyboardShouldPersistTaps="handled">
                    {content.provideToView(p.children)}
                </ScrollView>
                {!!p.buttons?.length &&
                    <View style={buttons.view}>
                        {buttons.provideToView(p.buttons.map(({ label, onClick, ...button }, i) =>
                            <m.Button key={i} {...button} onClick={() => {
                                if (onClick?.() !== false)
                                    close();
                            }}>
                                {label}
                            </m.Button>))}
                    </View>}
            </View>
        </View>
    );
}
