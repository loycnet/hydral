import {
    type ElementMouseEvent, type ImageFit, type ImageProps, type LinkProps, type ProgressBarProps, reactive,
} from '@loyc/hydral/react';
import { getProgress, getStates } from '@loyc/hydral/impl';
import { Image as NativeImage, Linking, type ImageResizeMode, type ImageStyle, type ViewStyle } from 'react-native';

import { Text, View } from '../basics/animatable.js';
import { usePressed } from '../hooks/usePressed.js';
import { claimTap, isTouchInProgress, makeClickEvent, mergeProps, useWidgetEvents } from '../hooks/events.js';
import { useWidgetStyle } from '../css/styling.js';

/** A bar that fills as a task progresses: a View with the role `progressbar` (see `getProgress`)
 *  holding a View, the part `fill`, whose width is the part of the task done. */
export const ProgressBar = reactive(function ProgressBar(p: ProgressBarProps) {
    const root = useWidgetStyle('ProgressBar', p);
    const progress = getProgress(p);
    return (
        <View {...mergeProps(p.nativeView, useWidgetEvents(p))} {...progress.attributes} nativeID={p.id}
              style={root.view}>
            <View style={[root.part('fill').view, { width: `${progress.fraction * 100}%` }]}/>
        </View>
    );
});

/** A picture from a URL: an `Image`, whose `resizeMode` comes from `fit`. React Native cannot know
 *  the size of a picture before it downloads it, so give the widget a size in its `style`. */
export const Image = reactive(function Image(p: ImageProps) {
    const root = useWidgetStyle('Image', p);
    return <NativeImage {...mergeProps(p.nativeImage, useWidgetEvents(p))} nativeID={p.id} source={{ uri: p.src }}
                        alt={p.alt} aria-label={p['aria-label'] ?? p.alt} resizeMode={resizeModes[p.fit ?? 'fill']}
                        style={toImageStyle(root.view)}/>;
});

/** A link: a Text with the role `link` that opens its URL with `Linking.openURL` unless an
 *  `onClick` handler calls `preventDefault()`. Touch clicks reach enclosing widgets first;
 *  activations without a touch run only this link's `onClick`, as Button's do.
 *  React Native has no tabs, so `newTab` does nothing. */
export const Link = reactive(function Link(p: LinkProps) {
    const [pressed, pressEvents] = usePressed();
    const root = useWidgetStyle('Link', p, getStates({ pressed }));
    // A touch's click comes along its path (see Button)
    const events = useWidgetEvents({ ...p, onClick: openUrlOnClick });
    return (
        <Text {...root.lines} {...mergeProps(p.nativeText, events, pressEvents)} role="link" nativeID={p.id}
              style={root.text}
              onPress={claimTap(e => {
                  if (!isTouchInProgress())
                      openUrlOnClick(makeClickEvent(e));
              })}>
            {root.provideToText(p.children)}
        </Text>
    );

    function openUrlOnClick(e: ElementMouseEvent) {
        p.onClick?.(e);
        // A touch event reaches enclosing widgets after this handler returns
        void Promise.resolve().then(() => {
            if (!e.defaultPrevented)
                Linking.openURL(p.href).catch((error: unknown) => console.warn(error));
        });
    }
});

const resizeModes: Record<ImageFit, ImageResizeMode> = {
    contain: 'contain', cover: 'cover', fill: 'stretch', none: 'center',
};

/** Converts a View's style to an Image's, which cannot scroll. */
function toImageStyle({ overflow, ...style }: ViewStyle): ImageStyle {
    return overflow === 'scroll' ? style : { ...style, overflow };
}
