import { c, e, linearGradient, m, reactive, s, useHeldState, type ScrollerAdornment } from '@holders/core/react';
import type { ReactNode } from 'react';

// The layout widgets: SplitPane, Scroller with adornments, GroupBox, Expander and Separator.
// Each section is an Expander.

const frame = { border: '1px solid #afb8c1', backgroundColor: '#ffffff' };

export const LayoutDemo = reactive(function LayoutDemo() {
    return (
        <c.FlexCol gap={12}>
            <m.Heading level={2}>Layout</m.Heading>
            <c.Expander title="A diagram in a Scroller, with a title bar and stumpy scroll bars as adornments" open>
                <DiagramDemo/>
            </c.Expander>
            <c.Expander title="Split panes" open>
                <SplitPaneDemo/>
            </c.Expander>
            <c.Expander title="A Scroller that fits its content until space runs out" open>
                <FitDemo/>
            </c.Expander>
            <c.Expander title="Group boxes and separators" open>
                <GroupDemo/>
            </c.Expander>
        </c.FlexCol>
    );
});

const DiagramDemo = reactive(function DiagramDemo() {
    const scrollX = useHeldState(0), scrollY = useHeldState(0), zoom = useHeldState(1);
    const adorned = useHeldState(true);
    const adornments: ScrollerAdornment[] = [
        ...adorned.get() ? [{ key: 'title', at: 'top-left', content: <TitleBar/> } as const] : [],
        { key: 'in', at: 'top-right', content: <m.Button onClick={() => zoomBy(1.25)}>Zoom in</m.Button> },
        { key: 'out', at: 'top-right', content: <m.Button onClick={() => zoomBy(0.8)}>Zoom out</m.Button> },
    ];
    return (
        <c.FlexCol gap={6}>
            <e.CheckBox label="Title bar and stumpy scroll bars" labelPlacement="top" labelAfter
                        value={adorned}/>
            <c.FlexCol style={{ ...frame, height: 320 }}>
                <c.Scroller scrollX={scrollX} scrollY={scrollY} gap={4} adornments={adornments}
                            scrollBars={adorned.get() ? 'stumpy' : 'platform'}>
                    <Diagram zoom={zoom.get()}/>
                </c.Scroller>
            </c.FlexCol>
            <m.Span>
                Scrolled to {Math.round(scrollX.get())}, {Math.round(scrollY.get())}. Scrolling to an end clears the
                adornments there: the title bar and buttons (top) and the scroll bars (right, bottom). The two
                top-right buttons stack side by side. <m.Span class="code">scrollBars="stumpy"</m.Span> adds the scroll bars:
                the vertical one keeps the corner, and each starts with a thumb 5% of the visible size
                (16 to 40px). If the bar is too long for its edge, it and its thumb shrink in proportion.
                The dotted rectangle marks the edges of the diagram, which has a 40px margin around its units.
            </m.Span>
        </c.FlexCol>
    );

    function zoomBy(factor: number) {
        zoom.set(zoom.get() * factor);
    }
});

function TitleBar() {
    return (
        <c.FlexRow style={{ padding: '4px 10px', backgroundColor: '#24292f', color: '#ffffff',
                            borderBottomRightRadius: 4 }}>
            Pump station P-7
        </c.FlexRow>
    );
}

/** A grid of units joined by pipes, 1150 × 650 pixels at a zoom of 1, with a 40px margin. */
function Diagram({ zoom }: { zoom: number }) {
    const unitFill = linearGradient('#dbeafe', '#ffffff', '#dbeafe');
    const units = [...Array(24).keys()].map(i => ({ i, x: 40 + i % 6 * 190, y: 40 + Math.floor(i / 6) * 170 }));
    return (
        <m.Svg width={1150 * zoom} height={650 * zoom} viewBox="0 0 1150 650" style={{ display: 'block' }}>
            <s.Rect x={0.5} y={0.5} width={1149} height={649} fill="none" stroke="#8c959f" strokeDasharray="2 2"/>
            {units.map(({ i, x, y }) =>
                <s.G key={i} stroke="#afb8c1" strokeWidth={2}>
                    {i % 6 < 5 && <s.Line x1={x + 120} y1={y + 30} x2={x + 190} y2={y + 30}/>}
                    {i < 18 && <s.Line x1={x + 60} y1={y + 60} x2={x + 60} y2={y + 170}/>}
                </s.G>)}
            {units.map(({ i, x, y }) =>
                <s.G key={i}>
                    <s.Rect x={x} y={y} width={120} height={60} rx={4} fill={unitFill} stroke="#0b63c5"/>
                    <s.Text x={x + 60} y={y + 35} textAnchor="middle" fontSize={14}>Unit {i + 1}</s.Text>
                </s.G>)}
        </m.Svg>
    );
}

const SplitPaneDemo = reactive(function SplitPaneDemo() {
    const treeWidth = useHeldState(180), message = useHeldState('');
    return (
        <c.FlexCol gap={12}>
            <m.Span>
                One pane has a size and the other takes the rest. Drag a separator, or focus it and press arrow keys.
            </m.Span>
            <c.FlexCol style={{ ...frame, height: 320 }}>
                <c.SplitPane left={{ size: treeWidth, minSize: 80 }}>
                    <Panel color="#dbeafe">Tree, {Math.round(treeWidth.get())}px wide</Panel>
                    <c.SplitPane bottom={{ size: 130, minSize: 30 }}>
                        <Panel color="#dcfce7">Details</Panel>
                        <Panel color="#fef3c7">Log, at least 30px tall</Panel>
                    </c.SplitPane>
                </c.SplitPane>
            </c.FlexCol>
            <m.Span>
                Both panes have preferred sizes (480px and 420px). When both fit, the pane you clicked last keeps its
                size and the other takes the rest; when they do not, they overlap, with that pane on top.
            </m.Span>
            <c.FlexCol style={{ ...frame, height: 240 }}>
                <c.SplitPane left={{ size: 480, minSize: 120 }} right={{ size: 420, minSize: 120 }}>
                    <Panel color="#fce7f3">
                        Chat
                        <e.TextBox label="Message" labelPlacement="top" value={message}
                                   tooltip="Hover or focus this InfoTip while this pane is tilted and covered"
                                   htmlInput={{ autoComplete: 'off' }}
                                   style={{ alignSelf: 'stretch', margin: '0 12px' }}/>
                    </Panel>
                    <Panel color="#ede9fe">Sidebar</Panel>
                </c.SplitPane>
            </c.FlexCol>
        </c.FlexCol>
    );
});

/** A pane's content: a colored rectangle 40px inside the pane's edges, with the children centered
 *  in it. The rectangle shrinks to nothing, and hides what overflows, in a small pane. */
function Panel({ color, children }: { color: string; children: ReactNode }) {
    return (
        <c.FlexCol style={{ flex: '1 1 0', padding: 40 }}>
            <c.FlexCol gap={8} style={{ flex: '1 1 0', alignItems: 'center', justifyContent: 'center',
                                        textAlign: 'center', overflow: 'hidden', borderRadius: 4,
                                        backgroundColor: color }}>
                {children}
            </c.FlexCol>
        </c.FlexCol>
    );
}

const FitDemo = reactive(function FitDemo() {
    const lines = useHeldState(3);
    return (
        <c.FlexRow gap={16} style={{ alignItems: 'flex-start' }}>
            <c.FlexCol style={{ height: 180, width: 240 }}>
                <c.Scroller sizing="fit" style={frame} scrollBars="none"
                            adornments={[{ at: 'right-top', content: <m.VScrollBar/> }]}>
                    {[...Array(lines.get()).keys()].map(i =>
                        <c.Div key={i} style={{ padding: '2px 8px' }}>Line {i + 1}</c.Div>)}
                </c.Scroller>
            </c.FlexCol>
            <m.Button onClick={() => lines.set(lines.get() + 1)}>Add a line</m.Button>
        </c.FlexRow>
    );
});

const GroupDemo = reactive(function GroupDemo() {
    const model = useHeldState('P-200'), flow = useHeldState(12), power = useHeldState(7.5);
    return (
        <c.FlexRow gap={16} style={{ alignItems: 'stretch', flexWrap: 'wrap' }}>
            <c.GroupBox title="Pump" style={{ flex: '1 1 240px' }}>
                <e.TextBox label="Model" value={model}/>
                <m.Separator/>
                <e.NumberBox label="Flow" value={flow} unit="m³/h"/>
            </c.GroupBox>
            <m.Separator/>
            <c.GroupBox title="Motor" style={{ flex: '1 1 240px' }}>
                <e.NumberBox label="Power" value={power} unit="kW"/>
            </c.GroupBox>
        </c.FlexRow>
    );
});
