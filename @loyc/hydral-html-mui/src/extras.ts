import type { HtmlInputProps } from '@loyc/hydral-html';
import type { ButtonProps } from '@mui/material/Button';
import type { CheckboxProps } from '@mui/material/Checkbox';
import type { DialogProps } from '@mui/material/Dialog';
import type { LinearProgressProps } from '@mui/material/LinearProgress';
import type { LinkProps } from '@mui/material/Link';
import type { OutlinedInputProps } from '@mui/material/OutlinedInput';
import type { SliderProps } from '@mui/material/Slider';
import type { SwitchProps } from '@mui/material/Switch';
import type { TabsProps } from '@mui/material/Tabs';

// Props that only the MUI head supports, which it passes to the MUI component that a widget
// renders. Their names start with `mui`, so that other heads ignore them (docs/design/widgets.md).
// The HTML head's props that name an HTML element, such as `htmlInput`, work too, where the MUI
// component renders that element. These declarations are types only:
// `import type {} from '@loyc/hydral-html-mui'` makes them available without bundling the head.

export type {
    HtmlButtonProps, HtmlDivProps, HtmlInputProps, HtmlSelectProps, HtmlTextAreaProps,
} from '@loyc/hydral-html';

declare module '@loyc/hydral/react' {
    interface TextBoxExtras { muiInput?: Partial<OutlinedInputProps> }
    interface TextAreaExtras { muiInput?: Partial<OutlinedInputProps> }
    interface NumberBoxExtras { muiInput?: Partial<OutlinedInputProps> }
    interface ComboBoxExtras { muiInput?: Partial<OutlinedInputProps> }
    interface SliderExtras { muiSlider?: Partial<SliderProps> }
    interface CheckBoxExtras { muiCheckbox?: Partial<CheckboxProps> }
    interface SwitchExtras { muiSwitch?: Partial<SwitchProps>; htmlInput?: HtmlInputProps }
    interface ButtonExtras { muiButton?: Partial<ButtonProps> }
    interface ModalExtras { muiDialog?: Partial<DialogProps> }
    interface TabStripExtras { muiTabs?: Partial<TabsProps> }
    interface ProgressBarExtras { muiLinearProgress?: Partial<LinearProgressProps> }
    interface LinkExtras { muiLink?: Partial<LinkProps> }
}
