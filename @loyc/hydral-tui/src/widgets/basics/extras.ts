import type { HostProps } from '../../host/nodes.js';
import type { TextInputProps } from '../../host/TextInput.js';

// Props that only the terminal head supports. Their names start with `tui`, so that other heads
// ignore them and cannot collide with them (docs/design/widgets.md). These declarations are types
// only: `import type {} from '@loyc/hydral-tui'` makes them available without bundling the head.

declare module '@loyc/hydral/react' {
    namespace ComponentExtras {
        interface TextBox { tuiInput?: Partial<TextInputProps> }
        interface TextArea { tuiInput?: Partial<TextInputProps> }
        interface NumberBox { tuiInput?: Partial<TextInputProps> }
        interface CheckBox { tuiBox?: HostProps }
        interface Switch { tuiBox?: HostProps }
        interface Button { tuiBox?: HostProps }
        interface Flex { tuiBox?: HostProps }
        interface Div { tuiBox?: HostProps }
        interface Span { tuiText?: HostProps }
        interface Heading { tuiText?: HostProps }
        interface ProgressBar { tuiBox?: HostProps }
        interface Image { tuiBox?: HostProps }
        interface Link { tuiText?: HostProps }
        interface Popup { tuiBox?: HostProps }
        interface InfoTip {
            /** Shows the bubble, as a FieldEditorFrame does while the keyboard hovers it (F1). */
            tuiOpen?: boolean;
            /** Leaves out the ⓘ, so that the bubble shows only while `tuiOpen` (a tooltip in `title` mode). */
            tuiIcon?: boolean;
        }
        interface Draggable { tuiBox?: HostProps }
        interface Grid { tuiBox?: HostProps }
        interface GridRow { tuiBox?: HostProps }
        interface Modal { tuiBox?: HostProps }
        interface MenuButton { tuiBox?: HostProps }
        interface ContextMenu { tuiBox?: HostProps }
        interface ButtonBar { tuiBox?: HostProps }
        /** Props of the list (the Box that scrolls and has the focus). */
        interface ListBox { tuiList?: HostProps }
        /** Props of the field that shows the chosen option and opens the list. */
        interface Select { tuiInput?: HostProps }
        interface ComboBox { tuiInput?: Partial<TextInputProps> }
    }
}
