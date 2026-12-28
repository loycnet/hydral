import { type FieldEditorFrameProps, m, reactive } from '@loyc/hydral/react';
import { isValueByLabel } from '@loyc/hydral/impl';
import { useState, type ReactNode } from 'react';

import { Text, View } from '../basics/animatable.js';
import { getStyleExtending, useWidgetStyle } from '../css/styling.js';
import { useWidgetEvents } from '../hooks/events.js';

/** The frame around an editor's control: the label, the adornments (`atStart`, `atEnd`) in a
 *  frame around the control, the tooltip, and the message. The root counts as a `Field` and as
 *  the editor's type, and has the state `label-<placement>` besides the editor's states.
 *  Parts: `line` (holding `label` and `control`), `control` (the frame and the InfoTip), `frame`,
 *  `adornment`, `value` (see `shownValue`; in the frame, or after `label` in a row, `labelLine`),
 *  `message`. A hidden label (`labelPlacement="none"`) is not rendered: the editor
 *  names its control with `FieldLogic.labelText` instead. With `labelPlacement="border"`, the
 *  control holds `outline`, a column of the label and the frame. If the frame has a top border,
 *  it moves up by half the label's measured height, so that its border runs through the label's
 *  middle (the label is drawn above it, with a background that hides the border). */
export const FieldEditorFrame = reactive(function FieldEditorFrame(p: FieldEditorFrameProps) {
    const placement = p.labelPlacement ?? 'left';
    const states = [...p.states ?? [], 'label-' + placement];
    const root = useWidgetStyle(p.type, { ...p, style: getStyleExtending('Field', p.style) }, states);
    const line = root.part('line'), control = line.part('control'), message = root.part('message');
    const isOnBorder = placement === 'border';
    const outline = control.part('outline');
    const frame = (isOnBorder ? outline : control).part('frame'), adornment = frame.part('adornment');
    const isValueAbove = isValueByLabel(p, placement);
    const aboveFrame = isOnBorder ? outline : line, labelLine = aboveFrame.part('labelLine');
    const label = (isValueAbove ? labelLine : aboveFrame).part('label'), below = root.part('below');
    const value = (isValueAbove ? labelLine : frame).part('value');
    const [labelHeight, setLabelHeight] = useState(0);
    const isFrameUnderLabel = isOnBorder && p.label !== undefined && !!frame.computed.borderTopWidth;
    const valueView = p.shownValue !== undefined
        && <View style={value.view}>{value.provideToView(p.shownValue)}</View>;
    const labelText = p.label !== undefined && placement !== 'none' &&
        <Text style={label.text} {...label.lines} nativeID={p.controlId && p.controlId + '-label'}
              onLayout={isFrameUnderLabel ? e => setLabelHeight(e.nativeEvent.layout.height) : undefined}>
            {label.provideToText(p.label)}
        </Text>;
    const labelView = isValueAbove ? <View style={labelLine.view}>{labelText}{valueView}</View> : labelText;
    // With labels on the left, the message (and the control, if there is no label) line up with
    // the controls of other fields
    const labelWidth = placement === 'left' && typeof label.computed.width === 'number' ? label.computed.width : 0;
    const columnGap = typeof line.computed.columnGap === 'number' ? line.computed.columnGap : 0;
    const indent = labelWidth ? { marginLeft: labelWidth + columnGap } : undefined;
    const frameView = (
        <View style={isFrameUnderLabel ? [frame.view, { marginTop: -labelHeight / 2 }] : frame.view}>
            {renderAdornment(p.atStart)}
            {frame.provideToView(p.render ? p.render({ input: p.children, value: valueView }) : p.children)}
            {!isValueAbove && !p.render && valueView}
            {renderAdornment(p.atEnd)}
        </View>
    );
    const events = useWidgetEvents(p);
    return (
        <View {...events} style={root.view} nativeID={p.id}>
            <View style={line.view}>
                {!isOnBorder && labelView}
                <View style={labelText ? control.view : [control.view, indent]}>
                    {isOnBorder ? <View style={outline.view}>{labelView}{frameView}</View> : frameView}
                    {p.tooltip !== undefined && control.provideToView(<m.InfoTip>{p.tooltip}</m.InfoTip>)}
                </View>
            </View>
            {p.message &&
                <Text style={[message.text, indent]} {...message.lines}
                      role={p.message.severity === 'Error' ? 'alert' : undefined}>
                    {p.message.shortMessage || p.message.message}
                </Text>}
            {p.nativeBelow !== undefined &&
                <View style={[below.view, indent]}>{below.provideToView(p.nativeBelow)}</View>}
        </View>
    );

    function renderAdornment(content: ReactNode) {
        return content !== undefined && <View style={adornment.view}>{adornment.provideToView(content)}</View>;
    }
});
