// Implementation toolkit for Hydral heads and low-level custom components: head-neutral widget
// logic hooks (`*Logic`), layout/virtualization helpers, styling engine integration, and internal
// utility types. App code should import from `@loyc/hydral` and `@loyc/hydral/react` instead.

export type * from './all-purpose/types.js';
export type { ControlAria, UntypedEditorProps, UntypedHolder } from './react/contracts/contracts.js';
export { makeGenericEditors } from './react/framework/genericEditors.js';
export type { AnyComponent } from './react/all-purpose/reactivity.js';
export type { SvgImplementations } from './react/contracts/svg.js';
export { useSvgPaint } from './react/logic/svgGradients.js';
export {
    getViewBoxMatrix, makeSvgDrawing, makeWebSvgDrawing, type SvgHitNode, type SvgHitSurface,
} from './react/logic/svgHitTesting.js';
export { ElementEventNames, LongPressMs, mergeProps, pickElementEvents, TapSlop } from './react/all-purpose/events.js';
export * from './react/logic/editing.js';
export * from './react/logic/lists.js';
export * from './react/logic/fieldPopups.js';
export * from './react/logic/navigation.js';
export * from './react/logic/dragging.js';
export * from './react/all-purpose/repeating.js';
export { StepperDrawing, StepperShapes } from './react/widgets/stepper.js';
export * from './react/logic/clearing.js';
export * from './react/logic/password.js';
export { getIconAccessibility, iconSheet } from './react/widgets/icon.js';
export {
    getCssColor, isSameColor, useColorBar, useColorEditing, type ColorBarLogic, type ColorEditLogic,
} from './react/logic/colorEditing.js';
export * from './react/logic/progress.js';
export { getButtonColorProperties, getButtonStyle, getRaisedStyle } from './react/contracts/buttonColors.js';
export {
    arePlatformScrollBarsHidden, computeScrollBarLength, computeScrollThumb, getRevealDelta, getScrollerAdornments,
    getScrollerStates, isOnTopOrBottom, layOutAdornments, storeScrollPosition, useScrollBar, useScrollBarCount,
    type AdornmentBox, type AdornmentLayout, type AdornmentPosition, type ScrollBarLogic, type ScrollThumb,
} from './react/logic/scrolling.js';
export * from './react/logic/splitting.js';
export * from './react/all-purpose/rows.js';
export * from './react/all-purpose/rowTree.js';
export * from './react/all-purpose/text.js';
export * from './react/logic/placing.js';
export * from './react/logic/grid.js';
export * from './react/logic/gridLayout.js';
export * from './react/all-purpose/refs.js';
export {
    addHeadingClass, blockTagSheet, getClassNames, getSpanTag, headingSheet, pickAccessibilityProps, SpanTags,
    spanTagSheet, splitAccessibilityProps,
} from './react/framework/styling.js';
export * from './react/framework/engineStyling.js';
