import { m, reactive, type FullFieldFrameProps } from '@holders/core/react';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { getStyleExtending, useWidgetStyle } from './styling.js';

/** The frame around an editor's control: the label, the adornments (`atStart`, `atEnd`) in a
 *  frame around the control, the tooltip, and the message. The root counts as a `Field` and as
 *  the editor's type, and has the state `label-<placement>` besides the editor's states.
 *  Parts: `line` (holding `label` and `control`), `control` (the frame and the InfoTip), `frame`,
 *  `adornment`, `message`. A hidden label (`labelPlacement="none"`) is not rendered: the editor
 *  names its control with `FieldState.labelText` instead. */
export const Field = reactive(function Field(p: FullFieldFrameProps) {
    const placement = p.labelPlacement ?? 'left';
    const states = [...p.states ?? [], 'label-' + placement];
    const root = useWidgetStyle(p.type, { ...p, style: getStyleExtending('Field', p.style) }, states);
    const line = root.part('line'), control = line.part('control'), frame = control.part('frame');
    const label = line.part('label'), adornment = frame.part('adornment'), message = root.part('message');
    const below = root.part('below');
    const labelText = p.label !== undefined && placement !== 'none' &&
        <Text style={label.text} {...label.lines} nativeID={p.controlId && p.controlId + '-label'}>
            {label.provideToText(p.label)}
        </Text>;
    // With labels on the left, the message (and the control, if there is no label) line up with
    // the controls of other fields
    const labelWidth = placement === 'left' && typeof label.computed.width === 'number' ? label.computed.width : 0;
    const columnGap = typeof line.computed.columnGap === 'number' ? line.computed.columnGap : 0;
    const indent = labelWidth ? { marginLeft: labelWidth + columnGap } : undefined;
    return (
        <View style={root.view} nativeID={p.id}>
            <View style={line.view}>
                {placement !== 'border' && labelText}
                <View style={labelText ? control.view : [control.view, indent]}>
                    <View style={frame.view}>
                        {placement === 'border' && labelText}
                        {renderAdornment(p.atStart)}
                        {frame.provideToView(p.children)}
                        {renderAdornment(p.atEnd)}
                    </View>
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
