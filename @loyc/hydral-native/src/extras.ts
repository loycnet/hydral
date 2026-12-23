import type { ReactNode, Ref } from 'react';
import type {
    HostInstance, ImageProps, PressableProps, ScrollViewInstance, ScrollViewProps, TextInputProps, TextProps,
    ViewProps,
} from 'react-native';

// Props that only the React Native head supports. Their names start with `native`, so that other
// heads ignore them and cannot collide with them (docs/design/widgets.md). These declarations are
// types only: `import type {} from '@loyc/hydral-native'` makes them available without bundling the head.

/** Props passed to a widget's ScrollView, including a ref to its scrolling controls. */
export interface NativeScrollViewProps extends ScrollViewProps {
    ref?: Ref<ScrollViewInstance>;
}

declare module '@loyc/hydral/react' {
    interface TextBoxExtras { nativeTextInput?: TextInputProps }
    interface TextAreaExtras { nativeTextInput?: TextInputProps }
    interface NumberBoxExtras { nativeTextInput?: TextInputProps }
    interface CheckBoxExtras { nativePressable?: PressableProps }
    interface SwitchExtras { nativePressable?: PressableProps }
    interface ButtonExtras { nativePressable?: PressableProps & { ref?: Ref<HostInstance> } }
    interface FlexExtras { nativeView?: ViewProps }
    interface DivExtras { nativeView?: ViewProps }
    interface GridExtras { nativeView?: ViewProps }
    interface GridRowExtras { nativeView?: ViewProps }
    interface SpanExtras { nativeText?: TextProps }
    interface HeadingExtras { nativeText?: TextProps }
    interface PopupExtras { nativeView?: ViewProps }
    interface ProgressBarExtras { nativeView?: ViewProps }
    interface ImageExtras { nativeImage?: Partial<ImageProps> }
    interface LinkExtras { nativeText?: TextProps }
}

declare module '@loyc/hydral/react' {
    interface ButtonBarExtras { nativeView?: ViewProps }
    interface GroupBoxExtras { nativeView?: ViewProps }
    interface ExpanderExtras { nativeView?: ViewProps }
    interface SeparatorExtras { nativeView?: ViewProps }
    interface ModalExtras { nativeView?: ViewProps }
    interface MenuButtonExtras { nativePressable?: PressableProps & { ref?: Ref<HostInstance> } }
    interface ContextMenuExtras { nativePressable?: PressableProps }
    interface TabsExtras { nativeView?: ViewProps }
    interface ListBoxExtras { nativeScrollView?: NativeScrollViewProps }
    interface ComboBoxExtras { nativeTextInput?: TextInputProps }
}

declare module '@loyc/hydral/react' {
    /** Content under the control, lined up with it (as the message is), such as a ComboBox's list
     *  of suggestions. */
    interface FieldExtras { nativeBelow?: ReactNode }
    interface DraggableExtras { nativeView?: ViewProps }
    interface ScrollerExtras { nativeScrollView?: NativeScrollViewProps }
}
