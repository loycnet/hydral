import { getTransitionsEnd, getTransitionValues, startTransitions, type RunningTransition } from '@loyc/hydral/css';
import { useEffect, useState, useSyncExternalStore, type ComponentType, type ReactNode, type Ref } from 'react';
import {
    AccessibilityInfo, Animated, Easing, Platform, Pressable as NativePressable, StyleSheet, Text as NativeText,
    View as NativeView, type HostInstance, type PressableProps, type StyleProp, type TextProps, type TextStyle,
    type ViewProps, type ViewStyle,
} from 'react-native';

// View, Text and Pressable with CSS transitions, which React Native lacks. Widgets use them in place
// of React Native's for nodes that they style. A style has the CSS property `transition` if its node
// has one (see `toViewStyle`); these components take it out, since React Native does not know it.
//
// The native driver, which does not wait for JavaScript, runs the transitions of the properties that
// it can change; for the others, the node renders again on each frame.

export const View = makeAnimatable<ViewProps>(NativeView, Animated.View);
/** The native driver cannot change text, whose style is in the layout of its paragraph. */
export const Text = makeAnimatable<TextProps>(NativeText);
/** A Pressable whose `style` is a function has no transitions. */
export const Pressable = makeAnimatable<PressableProps>(NativePressable,
    Animated.createAnimatedComponent(NativePressable));

interface AnyStyle {
    readonly [property: string]: unknown;
}

/** Makes a component that shows the transitions of its style. `AnimatedComponent` is `Component`
 *  for the native driver, if it can change its style. */
function makeAnimatable<P extends { style?: unknown }>(
    Component: ComponentType<P>, AnimatedComponent?: ComponentType<P>,
): (p: P & { ref?: Ref<HostInstance> }) => ReactNode {
    return function Animatable(p) {
        const style = typeof p.style === 'function' ? undefined
            : StyleSheet.flatten(p.style as StyleProp<ViewStyle & TextStyle>) as AnyStyle | undefined;
        // Decided once, since changing the type of the element would lose the state of its children
        const [canAnimate] = useState(style?.transition !== undefined);
        if (canAnimate) {
            const NativeComponent = Platform.OS !== 'web' && AnimatedComponent;
            return <Transitioning Component={NativeComponent || Component} isNative={!!NativeComponent}
                                  componentProps={p} target={style ?? noStyle}/>;
        }
        return <Component {...p}
                          {...style?.transition !== undefined && { style: { ...style, transition: undefined } }}/>;
    };
}

const noStyle: AnyStyle = {};
const noTransitions: readonly RunningTransition[] = [];

interface TransitionState {
    readonly target: AnyStyle;
    readonly running: readonly RunningTransition[];
    /** When all transitions end. */
    readonly end: number;
    /** The values to show now for the properties in transition that the native driver cannot change. */
    readonly values: AnyStyle;
    readonly native?: NativeValues;
}

/** Values that follow `progress`, which the native driver moves from 0 to 1. */
interface NativeValues {
    readonly progress: Animated.Value;
    readonly values: AnyStyle;
}

/** Renders `Component` with the style `target`, after transitions from the style before it. */
function Transitioning<P extends { style?: unknown }>({ Component, isNative, componentProps, target }: {
    Component: ComponentType<P>; isNative: boolean; componentProps: P; target: AnyStyle;
}) {
    const [state, setState] = useState<TransitionState>({ target, running: noTransitions, end: 0, values: noStyle });
    const reduceMotion = useSyncExternalStore(watchReducedMotion, () => isMotionReduced, () => false);
    if (target !== state.target || reduceMotion && state.running.length)
        setState(changeTarget(state, target, reduceMotion, isNative, Date.now()));
    const { running, end, native } = state, progress = native?.progress;
    useEffect(() => {
        if (progress) {
            const animation = Animated.timing(progress, {
                toValue: 1, duration: Math.max(1, end - Date.now()), easing: Easing.linear, useNativeDriver: true,
            });
            animation.start(({ finished }) => finished && setState(endTransitions));
            return () => animation.stop();
        }
        return undefined;
        // `end` changes only with `progress`
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [progress]);
    useEffect(() => {
        const others = getOtherTransitions(running, native);
        if (others.length) {
            let frame = requestAnimationFrame(function step() {
                const now = Date.now();
                if (now < end) {
                    setState(s => s.running === running ? { ...s, values: getTransitionValues(others, now) } : s);
                    frame = requestAnimationFrame(step);
                } else {
                    setState(endTransitions);
                }
            });
            return () => cancelAnimationFrame(frame);
        }
        return undefined;
        // `end` and `native` matter only when `running` changes
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [running]);
    return <Component {...componentProps} style={typeof componentProps.style === 'function' ? componentProps.style
        : { ...target, ...state.values, ...native?.values, transition: undefined }}/>;
}

function changeTarget(state: TransitionState, target: AnyStyle, reduceMotion: boolean, isNative: boolean, now: number)
    : TransitionState {
    const running = reduceMotion ? noTransitions : startTransitions(state.target, target, state.running, now);
    const held = heldProperties.filter(name => state.native && name in state.native.values);
    if (running === state.running && held.every(name => target[name] === state.target[name]))
        return { ...state, target };
    const end = Math.max(now + 1, running.length ? getTransitionsEnd(running) : 0);
    const native = isNative ? makeNativeValues(running, now, end, held, target) : undefined;
    return { target, running, end, native, values: getTransitionValues(getOtherTransitions(running, native), now) };
}

/** Shows the target, unless transitions still run. */
function endTransitions(state: TransitionState): TransitionState {
    const { target, running, end, native } = state;
    if (!running.length || Date.now() < end - 1)
        return state;
    const held = Object.entries(native?.values ?? {}).filter(([name]) => heldProperties.includes(name));
    return {
        target, running: noTransitions, end, values: noStyle,
        native: native && held.length ? { ...native, values: Object.fromEntries(held) } : undefined,
    };
}

/** Gets the transitions that the native driver does not run. */
function getOtherTransitions(running: readonly RunningTransition[], native: NativeValues | undefined) {
    return running.filter(t => !native || !(t.property in native.values));
}

/** The properties that must stay with the native driver once it has changed them on an element:
 *  React Native then ignores the values that React renders for them. Android puts the driver's last
 *  value in place of React's (`tagToSynchronousMountProps` in React Native's
 *  SurfaceMountingManager.kt), and iOS has a similar list. */
const heldProperties: readonly string[] = ['opacity', 'transform'];

/** Makes values with which the native driver runs those of the transitions that it can, until the
 *  time `end`, and shows the values in `target` of the other properties in `held`. Returns undefined
 *  if there are none. `Animated` has its own ideas of easing and of mixing values, so for each
 *  property it gets samples of the right values, a frame apart, between which it goes in straight
 *  lines. */
export function makeNativeValues(running: readonly RunningTransition[], now: number, end: number,
                                 held: readonly string[] = [], target: AnyStyle = noStyle): NativeValues | undefined {
    const progress = new Animated.Value(0);
    const values: { [property: string]: unknown } = {};
    for (const transition of running) {
        const { property, timing: { duration } } = transition;
        if (nativeProperties.test(property)) {
            // A change that takes no time takes 1 ms, since the inputs of an interpolation must grow
            const last = transition.start + duration, first = Math.max(now, Math.min(transition.start, last - 1));
            const count = Math.max(1, Math.min(60, Math.ceil((last - first) / 16)));
            const times = Array.from({ length: count + 1 }, (_, i) => first + (last - first) * i / count);
            // Android ignores `extrapolate: 'clamp'` for colors, so the samples must cover all of the time
            if (first > now)
                times.unshift(now);
            if (last < end)
                times.push(end);
            setValue(property, times.map(time => (time - now) / (end - now)),
                     times.map(time => getTransitionValues([transition], time)[property]));
        }
    }
    for (const property of held) {
        if (!(property in values)) {
            const value = property === 'opacity' ? Number(target.opacity ?? 1) : String(target.transform ?? 'scale(1)');
            setValue(property, [0, 1], [value, value]);
            if (!(property in values))
                console.warn(`@loyc/hydral-native: "${value}" has no effect after a transition of transform`);
        }
    }
    return Object.keys(values).length ? { progress, values } : undefined;

    function setValue(property: string, inputRange: number[], samples: (string | number)[]) {
        const interpolate = (outputRange: (string | number)[]) =>
            progress.interpolate<string | number>({ inputRange, outputRange });
        const value = property === 'transform' ? interpolateTransforms(samples.map(String), interpolate)
            : interpolate(samples);
        if (value !== undefined)
            values[property] = value;
    }
}

/** Makes the array of transforms that `Animated` needs in place of CSS text. */
function interpolateTransforms(texts: string[], interpolate: (outputRange: (string | number)[]) => unknown) {
    const samples = texts.map(parseTransform);
    return samples.every(sample => sample !== undefined)
        ? samples[0].map(([name], i) => ({ [name]: interpolate(samples.map(sample => sample[i][1])) })) : undefined;
}

/** The properties, in React Native styles, that the native driver can change. */
const nativeProperties = /^(opacity|transform|backgroundColor|border\w+(Color|Radius))$/;

/** Parses a CSS transform into names of functions and their arguments, as numbers or angles.
 *  Returns undefined if it has others, such as percentages or `matrix()`. */
function parseTransform(text: string): [name: string, value: number | string][] | undefined {
    const functions = text.match(/[^\s(]+\([^)]*\)/g)?.map((call): [string, number | string] | undefined => {
        const [, name, number, unit] =
            /^(translate[XY]|scale[XY]?|rotate[XYZ]?|skew[XY])\(\s*([-+.\de]+)(px|deg)?\s*\)$/.exec(call) ?? [];
        return name ? [name, unit === 'deg' ? `${number}deg` : Number(number)] : undefined;
    });
    return functions?.every(f => f !== undefined) ? functions : undefined;
}

/** Whether the user asked the system for less motion, once `watchReducedMotion` has found out. */
let isMotionReduced = false;
let isWatchingMotion = false;
const motionListeners = new Set<() => void>();

/** Subscribes animated nodes to changes of the system's reduced-motion preference. */
function watchReducedMotion(listener: () => void): () => void {
    motionListeners.add(listener);
    if (!isWatchingMotion) {
        isWatchingMotion = true;
        const onChange = (isReduced: boolean) => {
            isMotionReduced = isReduced;
            for (const listener of motionListeners)
                listener();
        };
        let hasChanged = false;
        AccessibilityInfo.addEventListener('reduceMotionChanged', isReduced => {
            hasChanged = true;
            onChange(isReduced);
        });
        void AccessibilityInfo.isReduceMotionEnabled().then(isReduced => {
            if (!hasChanged)
                onChange(isReduced);
        });
    }
    return () => { motionListeners.delete(listener); };
}
