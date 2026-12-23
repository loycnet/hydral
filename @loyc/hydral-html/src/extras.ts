import type { ComponentPropsWithRef, CSSProperties } from 'react';

// Props that only the HTML head supports. Their names start with `html`, so that other heads
// ignore them and cannot collide with them (docs/design/widgets.md). These declarations are types
// only: `import type { HtmlInputProps } from '@loyc/hydral-html'` makes them available to code that
// does not otherwise depend on this head, without bundling it.

/** Attributes for an `<input>`, such as `autoComplete`, and a `ref` to it. */
export type HtmlInputProps = ComponentPropsWithRef<'input'>;
export type HtmlTextAreaProps = ComponentPropsWithRef<'textarea'>;
export type HtmlSelectProps = ComponentPropsWithRef<'select'>;
export type HtmlButtonProps = ComponentPropsWithRef<'button'>;
export type HtmlDivProps = ComponentPropsWithRef<'div'>;
export type HtmlSpanProps = ComponentPropsWithRef<'span'>;
/** Props passed to an HTML heading element, including its ref. */
export type HtmlHeadingProps = ComponentPropsWithRef<'h1'>;
/** Props passed to an HTML link element, including its ref. */
export type HtmlAnchorProps = ComponentPropsWithRef<'a'>;
/** Props passed to an HTML image element, including its ref. */
export type HtmlImgProps = ComponentPropsWithRef<'img'>;

declare module '@loyc/hydral/css' {
    /** In the HTML head, style objects accept every CSS property that React knows. */
    interface ExtraStyleProps extends CssPropertiesWithColorNumbers {}
}

declare module '@loyc/hydral/react' {
    interface TextBoxExtras { htmlInput?: HtmlInputProps }
    interface TextAreaExtras { htmlTextArea?: HtmlTextAreaProps }
    interface NumberBoxExtras { htmlInput?: HtmlInputProps }
    interface SliderExtras { htmlInput?: HtmlInputProps }
    interface CheckBoxExtras { htmlInput?: HtmlInputProps }
    interface SwitchExtras { htmlButton?: HtmlButtonProps }
    interface SelectExtras { htmlSelect?: HtmlSelectProps }
    interface ButtonExtras { htmlButton?: HtmlButtonProps }
    interface FlexExtras { htmlDiv?: HtmlDivProps }
    interface DivExtras { htmlDiv?: HtmlDivProps }
    interface GridExtras { htmlDiv?: HtmlDivProps }
    interface GridRowExtras { htmlDiv?: HtmlDivProps }
    interface SpanExtras { htmlSpan?: HtmlSpanProps }
    interface HeadingExtras { htmlHeading?: HtmlHeadingProps }
    interface ProgressBarExtras { htmlDiv?: HtmlDivProps }
    interface ImageExtras { htmlImg?: HtmlImgProps }
    interface LinkExtras { htmlAnchor?: HtmlAnchorProps }
}

// ---- Popups, menus, dialogs and tabs ----

/** Attributes for a `<dialog>` and a ref to it. */
export type HtmlDialogProps = ComponentPropsWithRef<'dialog'>;

declare module '@loyc/hydral/react' {
    interface PopupExtras { htmlDiv?: HtmlDivProps }
    interface MenuButtonExtras { htmlButton?: HtmlButtonProps }
    interface ContextMenuExtras { htmlDiv?: HtmlDivProps }
    interface ModalExtras { htmlDialog?: HtmlDialogProps }
    interface TabsExtras { htmlDiv?: HtmlDivProps }
    interface ButtonBarExtras { htmlDiv?: HtmlDivProps }
}

// ---- Layout widgets ----

declare module '@loyc/hydral/react' {
    interface DraggableExtras { htmlDiv?: HtmlDivProps }
    /** Attributes for the element that scrolls, such as `aria-label`, and a `ref` to it. */
    interface ScrollerExtras { htmlViewport?: HtmlDivProps }
}

// ---- Lists, searchable selects, combo boxes and multiple choices ----

declare module '@loyc/hydral/react' {
    interface ListBoxExtras { htmlList?: HtmlDivProps }
    interface ComboBoxExtras { htmlInput?: HtmlInputProps }
    interface SelectExtras {
        /** True makes a Select a native `<select>` even if it is searchable; false makes it a
         *  `DropDownSelect` even if it is not. */
        htmlNative?: boolean;
    }
}

/** React's CSS properties, except that colors can also be numbers (see `formatIfColor`), but not
 *  in `scrollbarColor`, which takes two colors. */
type CssPropertiesWithColorNumbers = {
    [P in keyof CSSProperties]: CSSProperties[P]
        | (P extends 'scrollbarColor' ? never : P extends 'color' | `${string}Color` ? number : never)
};
