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
    namespace ComponentExtras {
        interface TextBox { nativeTextInput?: TextInputProps }
        interface TextArea { nativeTextInput?: TextInputProps }
        interface NumberBox { nativeTextInput?: TextInputProps }
        interface CheckBox { nativePressable?: PressableProps }
        interface Switch { nativePressable?: PressableProps }
        interface Button { nativePressable?: PressableProps & { ref?: Ref<HostInstance> } }
        interface Flex { nativeView?: ViewProps }
        interface Div { nativeView?: ViewProps }
        interface Grid { nativeView?: ViewProps }
        interface GridRow { nativeView?: ViewProps }
        interface Span { nativeText?: TextProps }
        interface Heading { nativeText?: TextProps }
        interface Popup { nativeView?: ViewProps }
        interface ProgressBar { nativeView?: ViewProps }
        interface Image { nativeImage?: Partial<ImageProps> }
        interface Link { nativeText?: TextProps }
        interface ButtonBar { nativeView?: ViewProps }
        interface GroupBox { nativeView?: ViewProps }
        interface Expander { nativeView?: ViewProps }
        interface Separator { nativeView?: ViewProps }
        interface Modal { nativeView?: ViewProps }
        interface MenuButton { nativePressable?: PressableProps & { ref?: Ref<HostInstance> } }
        interface ContextMenu { nativePressable?: PressableProps }
        interface Tabs { nativeView?: ViewProps }
        interface ListBox { nativeScrollView?: NativeScrollViewProps }
        interface ComboBox { nativeTextInput?: TextInputProps }
        /** Content under the control, lined up with it (as the message is), such as a ComboBox's list
         *  of suggestions. */
        interface FieldEditorFrame { nativeBelow?: ReactNode }
        interface Draggable { nativeView?: ViewProps }
        interface Scroller { nativeScrollView?: NativeScrollViewProps }
    }
}
