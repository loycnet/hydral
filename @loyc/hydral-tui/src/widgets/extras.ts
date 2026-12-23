import type { HostProps } from '../host/nodes.js';
import type { TextInputProps } from '../host/TextInput.js';

// Props that only the terminal head supports. Their names start with `tui`, so that other heads
// ignore them and cannot collide with them (docs/design/widgets.md). These declarations are types
// only: `import type {} from '@loyc/hydral-tui'` makes them available without bundling the head.

declare module '@loyc/hydral/react' {
    interface TextBoxExtras { tuiInput?: Partial<TextInputProps> }
    interface TextAreaExtras { tuiInput?: Partial<TextInputProps> }
    interface NumberBoxExtras { tuiInput?: Partial<TextInputProps> }
    interface CheckBoxExtras { tuiBox?: HostProps }
    interface SwitchExtras { tuiBox?: HostProps }
    interface ButtonExtras { tuiBox?: HostProps }
    interface FlexExtras { tuiBox?: HostProps }
    interface DivExtras { tuiBox?: HostProps }
    interface SpanExtras { tuiText?: HostProps }
    interface HeadingExtras { tuiText?: HostProps }
    interface ProgressBarExtras { tuiBox?: HostProps }
    interface ImageExtras { tuiBox?: HostProps }
    interface LinkExtras { tuiText?: HostProps }
    interface PopupExtras { tuiBox?: HostProps }
    interface InfoTipExtras {
        /** Shows the bubble, as a Field does while the keyboard hovers it (F1). */
        tuiOpen?: boolean;
        /** Leaves out the ⓘ, so that the bubble shows only while `tuiOpen` (a tooltip in `title` mode). */
        tuiIcon?: boolean;
    }
}

// Props of the layout widgets (milestone M3)
declare module '@loyc/hydral/react' {
    interface DraggableExtras { tuiBox?: HostProps }
    interface GridExtras { tuiBox?: HostProps }
    interface GridRowExtras { tuiBox?: HostProps }
}

// Props of the overlay widgets and lists (milestone M2)
declare module '@loyc/hydral/react' {
    interface ModalExtras { tuiBox?: HostProps }
    interface MenuButtonExtras { tuiBox?: HostProps }
    interface ContextMenuExtras { tuiBox?: HostProps }
    interface ButtonBarExtras { tuiBox?: HostProps }
    /** Props of the list (the Box that scrolls and has the focus). */
    interface ListBoxExtras { tuiList?: HostProps }
    /** Props of the field that shows the chosen option and opens the list. */
    interface SelectExtras { tuiInput?: HostProps }
    interface ComboBoxExtras { tuiInput?: Partial<TextInputProps> }
}
