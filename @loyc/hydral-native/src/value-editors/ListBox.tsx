import { type Editors, type ListBoxProps, m, reactive } from '@loyc/hydral/react';
import { getFieldFrameProps, getStates, mergeRefs, useField, useListEditing, useRowPlan } from '@loyc/hydral/impl';
import { useEffect, useRef, type ReactNode, type Ref } from 'react';
import { ScrollView, type LayoutChangeEvent, type ScrollViewInstance, type ScrollViewProps } from 'react-native';

import { Pressable, Text } from '../basics/animatable.js';
import { usePressed } from '../hooks/usePressed.js';
import { PartText, PartView, usePart } from '../css/styling.js';
import { claimTap } from '../hooks/events.js';

/** The height assumed for rows that a virtualized list has not measured yet: a touch target's. */
const defaultRowHeight = 44;

/** A list of options to choose one or several of. Its part `list` (a
 *  ScrollView with the role `list`) contains Pressables with the role `option` (parts `option`,
 *  with the states `selected`, `cursor` and `pressed`), and parts `gap`, which stand in for the
 *  rows of a virtualized list that are not rendered. A touch screen has no Ctrl key, so pressing a
 *  row of a multiple-choice list toggles it (`toggleOnClick` is true by default), and a long press
 *  chooses the rows from the row pressed last, as Shift+click does. With more than 100 options (or
 *  `virtualize`), it renders only the rows near the visible part of the list, measuring them as
 *  they appear (see `useRowPlan`). */
export const ListBox: Editors['ListBox'] = reactive(function ListBox<T>(p: ListBoxProps<T>) {
    const editing = useListEditing(p.selection && p.selMode === undefined
        ? { ...p, selMode: 'invertCtrl' } as ListBoxProps<T> : p);
    const field = useField(p, editing.error);
    const scroller = useRef<ScrollViewInstance>(null);
    /** The visible part of the list: the scroll position, and the height (0 until measured). */
    const view = useRef({ top: 0, height: 0, isLaidOut: false });
    const cursor = editing.cursor;
    const rows = useRowPlan(p.list.length, p.rowHeight ?? defaultRowHeight,
                            p.virtualize ?? p.list.length > 100, cursor >= 0 ? [cursor] : [],
                            editing.hasNone);
    const app = p.nativeScrollView;
    useEffect(() => showRow(cursor), [cursor]);
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('ListBox', p, field)}>
            <ListPart nestedScrollEnabled keyboardShouldPersistTaps="handled" scrollEventThrottle={16} {...app}
                      ref={mergeRefs(scroller, app?.ref)} nativeID={field.controlId} role="list"
                      aria-label={field.labelText}
                      aria-disabled={field.disabled || undefined}
                      onLayout={e => {
                          app?.onLayout?.(e);
                          view.current.height = e.nativeEvent.layout.height;
                          reportVisiblePart();
                          if (!view.current.isLaidOut) {
                              view.current.isLaidOut = true;
                              // Like a native list, it shows its first chosen row
                              showRow(editing.findChosenRow());
                          }
                      }}
                      onScroll={e => {
                          app?.onScroll?.(e);
                          view.current.top = e.nativeEvent.contentOffset.y;
                          view.current.height = e.nativeEvent.layoutMeasurement.height || view.current.height;
                          reportVisiblePart();
                      }}>
                {editing.hasNone && renderRow(-1)}
                {rows.slots.map(slot => 'row' in slot ? renderRow(slot.row)
                    : <PartView key={'gap ' + slot.gapBefore} part="gap" style={{ height: slot.height }}/>)}
                {!p.list.length && p.placeholder !== undefined
                    && <PartText part="placeholder">{p.placeholder}</PartText>}
            </ListPart>
        </m.FieldEditorFrame>
    );

    function renderRow(index: number) {
        return (
            <OptionRow key={editing.getRowKey(index)} label={editing.getRowLabel(index)}
                       isSelected={editing.isSelected(index)} isCursor={index === cursor} disabled={field.disabled}
                       onPress={() => editing.onRowClick(index, {})}
                       onLongPress={editing.isMultiple
                           ? () => editing.onRowClick(index, { shiftKey: true }) : undefined}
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
                   style={option.view} onPress={claimTap(p.onPress)} onLongPress={p.onLongPress} onLayout={p.onLayout}>
            <Text style={option.font}>{option.provideToText(p.label)}</Text>
        </Pressable>
    );
}
