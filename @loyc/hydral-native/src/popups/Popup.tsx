import { t } from '@loyc/hydral';
import { c, type InfoTipProps, type PopupProps, reactive } from '@loyc/hydral/react';
import { getEdgeRect, placePopup } from '@loyc/hydral/impl';
import { useMemo, useRef, useState } from 'react';
import { Modal, StyleSheet, useWindowDimensions, type HostInstance, type LayoutRectangle } from 'react-native';

import { Pressable, Text, View } from '../basics/animatable.js';
import { useWidgetStyle } from '../css/styling.js';
import { claimTap, mergeProps, useWidgetEvents } from '../hooks/events.js';

/** Content shown next to its anchor while `open` holds true, in a transparent Modal, which is
 *  React Native's way to draw above everything else. A press outside it or Android's back button
 *  sets `open` to false. Its content is mounted only while it is shown. The anchor is measured
 *  when the popup opens (in window coordinates, with `getBoundingClientRect()` for a ref), and
 *  again when the window changes size. */
export const Popup = reactive(function Popup(p: PopupProps) {
    return p.open.get() ? <PopupModal {...p}/> : null;
});

// Renders the content only once the Modal is shown, since `autoFocus` fails before that on Android
function PopupModal(p: PopupProps) {
    const [isShown, setIsShown] = useState(false);
    return (
        <Modal transparent visible statusBarTranslucent navigationBarTranslucent animationType="none"
               onShow={() => setIsShown(true)} onRequestClose={() => p.open.set(false)}>
            {isShown && <OpenPopup {...p}/>}
        </Modal>
    );
}

function OpenPopup(p: PopupProps) {
    const root = useWidgetStyle('Popup', p);
    const window = useWindowDimensions();
    const anchor = useMemo(() => getEdgeRect(p.anchor), [p.anchor, window.width, window.height]);
    const [size, setSize] = useState<Pick<LayoutRectangle, 'width' | 'height'>>();
    // The popup is no taller than the window or its style's `maxHeight`. Its measured height may
    // exceed that limit by a fraction of a pixel, which would make it seem not to fit below its anchor
    const limit = Math.min(Math.max(0, window.height - 16),
                           typeof root.view.maxHeight === 'number' ? root.view.maxHeight : Infinity);
    const events = useWidgetEvents(p);
    const placement = size && placePopup(anchor, { width: size.width, height: Math.min(size.height, limit) }, window,
                                         { beside: p.beside });
    return (
        <View style={StyleSheet.absoluteFill}>
            <Pressable style={StyleSheet.absoluteFill} importantForAccessibility="no"
                       onPress={claimTap(() => p.open.set(false))}/>
            <View {...mergeProps(p.nativeView, events)} nativeID={p.id}
                  style={[root.view, {
                      position: 'absolute', left: placement?.left ?? 0, top: placement?.top ?? 0,
                      maxHeight: Math.min(placement?.maxHeight ?? limit, limit),
                      opacity: placement ? 1 : 0,
                  }]}
                  onLayout={e => {
                      const { width, height } = e.nativeEvent.layout;
                      if (width !== size?.width || height !== size?.height)
                          setSize({ width, height });
                  }}>
                {root.provideToView(p.children)}
            </View>
        </View>
    );
}

/** An "i" (or its `icon`) that shows its children in a Popup (part `bubble`) when pressed. */
export const InfoTip = reactive(function InfoTip(p: InfoTipProps) {
    const root = useWidgetStyle('InfoTip', p);
    const [open, setOpen] = useState(false);
    const anchor = useRef<HostInstance>(null);
    const bubble = root.part('bubble');
    const events = useWidgetEvents(p);
    return (
        <Pressable {...events} ref={anchor} nativeID={p.id} role="button"
                   aria-label={p.iconLabel ?? t('More information')}
                   style={root.view}
                   onPress={claimTap(() => setOpen(true))}>
            {p.icon === undefined ? <Text style={root.font}>i</Text> : root.provideToView(p.icon)}
            {root.provideToView(
                <c.Popup open={{ get: () => open, set: setOpen }} anchor={anchor}>
                    <View style={bubble.view}>{bubble.provideToView(p.children)}</View>
                </c.Popup>)}
        </Pressable>
    );
});
