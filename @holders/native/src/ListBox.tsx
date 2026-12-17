import {
    getFieldFrameProps, getOptionKey, getOptionLabel, m, reactive, useField, useListEditing, useRowPlan,
    type Editors, type ListBoxProps, type MultiListBoxProps,
} from '@holders/core/react';
import { useEffect, useRef, type ReactNode, type Ref } from 'react';
import {
    Pressable, ScrollView, Text, View, type LayoutChangeEvent, type ScrollViewInstance, type ScrollViewProps,
} from 'react-native';

import { getStates, usePressed } from './Button.js';
import { PartText, usePart } from './styling.js';

/** The height assumed for rows that a virtualized list has not measured yet: a touch target's. */
const defaultRowHeight = 44;

/** A list of options to choose one of or, if `multiple`, any number of. Its part `list` (a
 *  ScrollView with the role `list`) contains Pressables with the role `option` (parts `option`,
 *  with the states `selected`, `cursor` and `pressed`), and parts `gap`, which stand in for the
 *  rows of a virtualized list that are not rendered. A touch screen has no Ctrl key, so pressing a
 *  row of a multiple-choice list toggles it (`toggleOnClick` is true by default), and a long press
 *  chooses the rows from the row pressed last, as Shift+click does. With more than 100 options (or
 *  `virtualize`), it renders only the rows near the visible part of the list, measuring them as
 *  they appear (see `useRowPlan`). */
export const ListBox: Editors['ListBox'] = reactive(function ListBox<T>(p: ListBoxProps<T> | MultiListBoxProps<T>) {
    const editing = useListEditing({ ...p, toggleOnClick: p.toggleOnClick ?? true });
    const field = useField(p, editing.error);
    const scroller = useRef<ScrollViewInstance>(null);
    /** The visible part of the list: the scroll position, and the height (0 until measured). */
    const view = useRef({ top: 0, height: 0, isLaidOut: false });
    const cursor = editing.cursor;
    const rows = useRowPlan(p.options.length, p.rowHeight ?? defaultRowHeight,
                            p.virtualize ?? p.options.length > 100, cursor >= 0 ? [cursor] : []);
    const app = p.nativeScrollView;
    useEffect(() => showRow(cursor), [cursor]);
    return (
        <m.Field {...getFieldFrameProps('ListBox', p, field)}>
            <ListPart nestedScrollEnabled keyboardShouldPersistTaps="handled" scrollEventThrottle={16} {...app}
                      ref={scroller} nativeID={field.controlId} role="list" aria-label={field.labelText}
                      aria-disabled={field.disabled || undefined}
                      onLayout={e => {
                          app?.onLayout?.(e);
                          view.current.height = e.nativeEvent.layout.height;
                          reportVisiblePart();
                          if (!view.current.isLaidOut) {
                              view.current.isLaidOut = true;
                              // Like a native list, it shows its first chosen row
                              showRow(p.options.findIndex((_, i) => editing.isSelected(i)));
                          }
                      }}
                      onScroll={e => {
                          app?.onScroll?.(e);
                          view.current.top = e.nativeEvent.contentOffset.y;
                          view.current.height = e.nativeEvent.layoutMeasurement.height || view.current.height;
                          reportVisiblePart();
                      }}>
                {rows.slots.map(slot => 'row' in slot ? renderRow(slot.row)
                    : <Gap key={'gap ' + slot.gapBefore} height={slot.height}/>)}
                {!p.options.length && p.placeholder !== undefined
                    && <PartText part="placeholder">{p.placeholder}</PartText>}
            </ListPart>
        </m.Field>
    );

    function renderRow(index: number) {
        return (
            <OptionRow key={'option ' + getOptionKey(p, index)} label={getOptionLabel(p, p.options[index])}
                       isSelected={editing.isSelected(index)} isCursor={index === cursor} disabled={field.disabled}
                       onPress={() => editing.onRowClick(index, {})}
                       onLongPress={p.multiple ? () => editing.onRowClick(index, { shift: true }) : undefined}
                       onLayout={e => rows.setRowHeight(index, e.nativeEvent.layout.height)}/>
        );
    }

    function reportVisiblePart() {
        const { top, height } = view.current;
        rows.setVisiblePart(top, height ? top + height : undefined);
    }

    /** Scrolls the list so that a row is visible. */
    function showRow(index: number) {
        const y = rows.findScrollToShow(index);
        if (y !== undefined)
            scroller.current?.scrollTo({ y, animated: false });
    }
});

function ListPart(p: ScrollViewProps & { ref: Ref<ScrollViewInstance> }) {
    const list = usePart('list');
    return <ScrollView {...p} style={[list.view, p.style]}>{list.provideToView(p.children)}</ScrollView>;
}

interface OptionRowProps {
    label: ReactNode;
    isSelected: boolean;
    isCursor: boolean;
    disabled: boolean;
    onPress(): void;
    onLongPress: (() => void) | undefined;
    onLayout(e: LayoutChangeEvent): void;
}

function OptionRow(p: OptionRowProps) {
    const [pressed, pressEvents] = usePressed();
    const option = usePart('option', getStates({ selected: p.isSelected, cursor: p.isCursor, pressed }));
    return (
        <Pressable {...pressEvents} role="option" aria-selected={p.isSelected} disabled={p.disabled}
                   style={option.view} onPress={p.onPress} onLongPress={p.onLongPress} onLayout={p.onLayout}>
            <Text style={option.font}>{option.provideToText(p.label)}</Text>
        </Pressable>
    );
}

/** Stands in for rows of a virtualized list that are not rendered. */
function Gap(p: { height: number }) {
    return <View style={[usePart('gap').view, { height: p.height }]}/>;
}
