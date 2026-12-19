import { m, reactive, type FullFieldFrameProps } from '@holders/core/react';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { getStyleExtending, useWidgetStyle } from './styling.js';
import { useWidgetEvents } from './events.js';

/** The frame around an editor's control: the label, the adornments (`atStart`, `atEnd`) in a
 *  frame around the control, the tooltip, and the message. The root counts as a `Field` and as
 *  the editor's type, and has the state `label-<placement>` besides the editor's states.
 *  Parts: `line` (holding `label` and `control`), `control` (the frame and the InfoTip), `frame`,
 *  `adornment`, `message`. A hidden label (`labelPlacement="none"`) is not rendered: the editor
 *  names its control with `FieldState.labelText` instead. With `labelPlacement="border"`, the
 *  control holds `outline`, a column of `notch` and the frame. `notch` holds the label between
 *  `edgeStart` and `edgeEnd`, whose `edge`s can draw the top of the frame's border on either side
 *  of the label, through its middle. */
export const Field = reactive(function Field(p: FullFieldFrameProps) {
    const placement = p.labelPlacement ?? 'left';
    const states = [...p.states ?? [], 'label-' + placement];
    const root = useWidgetStyle(p.type, { ...p, style: getStyleExtending('Field', p.style) }, states);
    const line = root.part('line'), control = line.part('control'), message = root.part('message');
    const isOnBorder = placement === 'border';
    const outline = control.part('outline'), notch = outline.part('notch');
    const edgeStart = notch.part('edgeStart'), edgeEnd = notch.part('edgeEnd');
    const frame = (isOnBorder ? outline : control).part('frame'), adornment = frame.part('adornment');
    const label = (isOnBorder ? notch : line).part('label'), below = root.part('below');
    const labelText = p.label !== undefined && placement !== 'none' &&
        <Text style={label.text} {...label.lines} nativeID={p.controlId && p.controlId + '-label'}>
            {label.provideToText(p.label)}
        </Text>;
    // With labels on the left, the message (and the control, if there is no label) line up with
    // the controls of other fields
    const labelWidth = placement === 'left' && typeof label.computed.width === 'number' ? label.computed.width : 0;
    const columnGap = typeof line.computed.columnGap === 'number' ? line.computed.columnGap : 0;
    const indent = labelWidth ? { marginLeft: labelWidth + columnGap } : undefined;
    const frameView = (
        <View style={frame.view}>
            {renderAdornment(p.atStart)}
            {frame.provideToView(p.children)}
            {renderAdornment(p.atEnd)}
        </View>
    );
    const events = useWidgetEvents(p);
    return (
        <View {...events} style={root.view} nativeID={p.id}>
            <View style={line.view}>
                {!isOnBorder && labelText}
                <View style={labelText ? control.view : [control.view, indent]}>
                    {isOnBorder
                        ? <View style={outline.view}>
                            <View style={notch.view}>
                                <View style={edgeStart.view}><View style={edgeStart.part('edge').view}/></View>
                                {labelText}
                                <View style={edgeEnd.view}><View style={edgeEnd.part('edge').view}/></View>
                            </View>
                            {frameView}
                        </View>
                        : frameView}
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
