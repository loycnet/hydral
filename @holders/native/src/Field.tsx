import type { StyleProperties } from '@holders/core/css';
import { m, reactive, type FullFieldFrameProps } from '@holders/core/react';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { useWidgetStyle } from './styling.js';

/** The frame around an editor's control: the label, the adornments (`atStart`, `atEnd`) in a
 *  frame around the control, the tooltip, and the message. The root counts as a `Field` and as
 *  the editor's type, and has the state `label-<placement>` besides the editor's states.
 *  Parts: `line` (holding `label` and `control`), `control` (the frame and the InfoTip), `frame`,
 *  `adornment`, `message`. A hidden label (`labelPlacement="none"`) is not rendered: the editor
 *  names its control with `FieldState.labelText` instead. */
export const Field = reactive(function Field(p: FullFieldFrameProps) {
    const placement = p.labelPlacement ?? 'left';
    const states = [...p.states ?? [], 'label-' + placement];
    const root = useWidgetStyle(p.type, { ...p, style: getFieldStyle(p.style) }, states);
    const line = root.part('line'), control = line.part('control'), frame = control.part('frame');
    const label = line.part('label'), adornment = frame.part('adornment'), message = root.part('message');
    const labelText = p.label !== undefined && placement !== 'none' &&
        <Text style={label.text} nativeID={p.controlId && p.controlId + '-label'}>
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
                <Text style={[message.text, indent]}
                      role={p.message.severity === 'Error' ? 'alert' : undefined}>
                    {p.message.shortMessage || p.message.message}
                </Text>}
        </View>
    );

    function renderAdornment(content: ReactNode) {
        return content !== undefined && <View style={adornment.view}>{adornment.provideToView(content)}</View>;
    }
});

const fieldStyles = new WeakMap<StyleProperties, StyleProperties>();
const plainFieldStyle: StyleProperties = { extends: ['Field'] };

/** Adds `Field` to the names that an editor's root counts as, keeping the style object stable,
 *  so that the root's style is computed again only when its own style changes. */
function getFieldStyle(style: StyleProperties | undefined): StyleProperties {
    if (!style)
        return plainFieldStyle;
    let fieldStyle = fieldStyles.get(style);
    if (!fieldStyle)
        fieldStyles.set(style, fieldStyle = { ...style, extends: ['Field', ...style.extends ?? []] });
    return fieldStyle;
}
