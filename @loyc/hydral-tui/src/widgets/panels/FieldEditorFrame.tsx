import {
    type ElementFocusEvent, type ElementPointerEvent, type FieldEditorFrameProps, m, reactive,
} from '@loyc/hydral/react';
import { isValueByLabel, mergeProps, pickAccessibilityProps } from '@loyc/hydral/impl';
import { useState, type ReactNode } from 'react';

import { Box, Text } from '../../host/components.js';
import type { HostEvent } from '../../host/dispatch.js';
import { getStates, getStyleExtending, pickEvents, useFocused, useWidgetStyle } from '../css/styling.js';

/** The frame around an editor's control: the label, the adornments (`atStart`, `atEnd`) in a frame
 *  around the control, the tooltip, and the message. The root counts as a `Field` and as the
 *  editor's type, and has the state `label-<placement>` besides the editor's states, `focus`
 *  while anything in it has the focus, and `part-focus` while a focusable part other than the
 *  control has it (a unit picker, a stepper, a password's Show button; not a popup that the field
 *  opened), so that the style sheet can tell the two apart. Parts: `line` (holding `label` and
 *  `control`), `control` (the frame and the InfoTip), `frame`, `adornment`, `message`. With
 *  `labelPlacement="border"`, the label goes inside the frame, which the style sheet draws as a
 *  box with the label over its top border. A `shownValue` goes in the part `value`: in the frame, or
 *  after a label above the control in a row (part `labelLine`).
 *  Hovering the field with the keyboard (F1) shows its tooltip, as hovering the ⓘ
 *  does; a tooltip in `title` mode has no ⓘ and shows only that way, or while the mouse hovers. */
export const FieldEditorFrame = reactive(function FieldEditorFrame(p: FieldEditorFrameProps) {
    const placement = p.labelPlacement ?? 'left';
    const [focused, focusEvents] = useFocused();
    const [isPartFocused, setPartFocused] = useState(false);
    // Hover from the keyboard (or a click that nothing handled) shows the tooltip
    const [help, setHelp] = useState<'keyboard' | 'mouse'>();
    const isTitle = p.tooltipMode === 'title' && typeof p.tooltip === 'string';
    const states = [...p.states ?? [], 'label-' + placement,
                    ...getStates({ focus: focused, 'part-focus': focused && isPartFocused })];
    const root = useWidgetStyle(p.type, { ...p, style: getStyleExtending('Field', p.style) }, states);
    const line = root.part('line'), control = line.part('control'), message = root.part('message');
    const frame = control.part('frame'), adornment = frame.part('adornment');
    const isOnBorder = placement === 'border';
    const isValueAbove = isValueByLabel(p, placement), aboveControl = isOnBorder ? frame : line;
    const labelLine = aboveControl.part('labelLine');
    const label = (isValueAbove ? labelLine : aboveControl).part('label');
    const value = (isValueAbove ? labelLine : frame).part('value');
    const valueNode = p.shownValue !== undefined
        && <Box style={value.style}>{value.provideToBox(p.shownValue)}</Box>;
    const labelText = p.label !== undefined && placement !== 'none' &&
        <Text id={p.controlId && p.controlId + '-label'} style={label.style}>{label.provideToText(p.label)}</Text>;
    const labelNode = isValueAbove ? <Box style={labelLine.style}>{labelText}{valueNode}</Box> : labelText;
    // With labels on the left, the message (and the control, if there is no label) line up with
    // the controls of other fields
    const labelWidth = placement === 'left' && typeof label.computed.width === 'number' ? label.computed.width : 0;
    const columnGap = typeof line.computed.columnGap === 'number' ? line.computed.columnGap : 0;
    const indent = labelWidth ? { marginLeft: labelWidth + columnGap } : undefined;
    // In the border, the InfoTip goes inside the frame, so that the frames of fields one after another
    // can join
    const tip = p.tooltip !== undefined && <m.InfoTip tuiOpen={!!help} tuiIcon={!isTitle}>{p.tooltip}</m.InfoTip>;
    const showHelp = (e: ElementPointerEvent) => {
        if (e.pointerType !== 'mouse' || isTitle)
            setHelp(e.pointerType === 'mouse' ? 'mouse' : 'keyboard');
    };
    return (
        <Box {...pickAccessibilityProps(p)} id={p.id} style={root.style}
             {...mergeProps(pickEvents(p), { ...focusEvents, onFocus, onPointerEnter: showHelp,
                                                   onPointerLeave: () => setHelp(undefined) })}>
            <Box style={line.style}>
                {!isOnBorder && labelNode}
                <Box style={labelNode ? control.style : { ...control.style, ...indent }}>
                    <Box style={frame.style}>
                        {isOnBorder && labelNode}
                        {renderAdornment(p.atStart)}
                        {frame.provideToBox(p.render ? p.render({ input: p.children, value: valueNode }) : p.children)}
                        {!isValueAbove && !p.render && valueNode}
                        {renderAdornment(p.atEnd)}
                        {isOnBorder && tip && frame.provideToBox(tip)}
                    </Box>
                    {!isOnBorder && tip && control.provideToBox(tip)}
                </Box>
            </Box>
            {p.message &&
                <Text style={indent ? { ...message.style, ...indent } : message.style}
                      role={p.message.severity === 'Error' ? 'alert' : undefined}>
                    {p.message.shortMessage || p.message.message}
                </Text>}
        </Box>
    );

    function onFocus(e: ElementFocusEvent & HostEvent) {
        focusEvents.onFocus();
        let node = e.target;
        while (node !== e.currentTarget && !node.props.layer)
            node = node.parent!;
        setPartFocused(e.target.props.id !== p.controlId && !node.props.layer);
    }
    function renderAdornment(content: ReactNode) {
        return content !== undefined && <Box style={adornment.style}>{adornment.provideToBox(content)}</Box>;
    }
});
