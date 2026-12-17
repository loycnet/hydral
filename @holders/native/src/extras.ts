import type { PressableProps, TextInputProps, TextProps, ViewProps } from 'react-native';

// Props that only the React Native head supports. Their names start with `native`, so that other
// heads ignore them and cannot collide with them (see docs/widgets.md). These declarations are
// types only: `import type {} from '@holders/native'` makes them available without bundling the head.

declare module '@holders/core/react' {
    interface TextBoxExtras { nativeTextInput?: TextInputProps }
    interface TextAreaExtras { nativeTextInput?: TextInputProps }
    interface NumberBoxExtras { nativeTextInput?: TextInputProps }
    interface CheckBoxExtras { nativePressable?: PressableProps }
    interface SwitchExtras { nativePressable?: PressableProps }
    interface ButtonExtras { nativePressable?: PressableProps }
    interface FlexExtras { nativeView?: ViewProps }
    interface SpanExtras { nativeText?: TextProps }
    interface PopupExtras { nativeView?: ViewProps }
}

declare module '@holders/core/react' {
    interface ButtonBarExtras { nativeView?: ViewProps }
    interface GroupBoxExtras { nativeView?: ViewProps }
    interface ExpanderExtras { nativeView?: ViewProps }
    interface SeparatorExtras { nativeView?: ViewProps }
}
