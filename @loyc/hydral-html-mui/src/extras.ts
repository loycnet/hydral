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
    namespace ComponentExtras {
        interface TextBox { muiInput?: Partial<OutlinedInputProps> }
        interface TextArea { muiInput?: Partial<OutlinedInputProps> }
        interface NumberBox { muiInput?: Partial<OutlinedInputProps> }
        interface ComboBox { muiInput?: Partial<OutlinedInputProps> }
        interface Slider { muiSlider?: Partial<SliderProps> }
        interface CheckBox { muiCheckbox?: Partial<CheckboxProps> }
        interface Switch { muiSwitch?: Partial<SwitchProps>; htmlInput?: HtmlInputProps }
        interface Button { muiButton?: Partial<ButtonProps> }
        interface Modal { muiDialog?: Partial<DialogProps> }
        interface TabStrip { muiTabs?: Partial<TabsProps> }
        interface ProgressBar { muiLinearProgress?: Partial<LinearProgressProps> }
        interface Link { muiLink?: Partial<LinkProps> }
    }
}
