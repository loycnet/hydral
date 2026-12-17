import { c, e, m, reactive, useHeldState, type ScrollerAdornment } from '@holders/core/react';
import type { ReactNode } from 'react';

// The layout widgets: SplitPane, Scroller with adornments, GroupBox, Expander and Separator.
// Each section is an Expander.

const frame = { border: '1px solid #afb8c1', backgroundColor: '#ffffff' };

export const LayoutDemo = reactive(function LayoutDemo() {
    return (
        <c.FlexCol gap={12}>
            <h2>Layout</h2>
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
    // With `adorned` off, the browser's own scroll bars appear, since no m.HScrollBar or
    // m.VScrollBar is among the adornments
    const adornments: ScrollerAdornment[] = [
        ...adorned.get() ? [{ key: 'title', at: 'top-left', content: <TitleBar/> } as const] : [],
        { key: 'in', at: 'top-right', content: <m.Button onClick={() => zoomBy(1.25)}>Zoom in</m.Button> },
        { key: 'out', at: 'top-right', content: <m.Button onClick={() => zoomBy(0.8)}>Zoom out</m.Button> },
        ...adorned.get() ? [{ key: 'h', at: 'bottom-right', content: <m.HScrollBar/> } as const,
                            { key: 'v', at: 'right-bottom', content: <m.VScrollBar/> } as const] : [],
    ];
    return (
        <c.FlexCol gap={6}>
            <e.CheckBox label="Title bar and stumpy scroll bars" labelPlacement="top" labelAfter
                        value={adorned}/>
            <c.FlexCol style={{ ...frame, height: 320 }}>
                <c.Scroller scrollX={scrollX} scrollY={scrollY} gap={4} adornments={adornments}>
                    <Diagram zoom={zoom.get()}/>
                </c.Scroller>
            </c.FlexCol>
            <span>
                Scrolled to {Math.round(scrollX.get())}, {Math.round(scrollY.get())}. Scrolling to an end clears the
                adornments there: the title bar and buttons (top) and the scroll bars (right, bottom). The two
                top-right buttons stack side by side; the vertical scroll bar starts above the horizontal one,
                which was listed first and so keeps the corner. The dotted rectangle marks the edges of the
                diagram itself, which leaves 40px of space left of and above its units, and about 100px right
                of and below them.
            </span>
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

/** A grid of units joined by pipes, 1200 × 720 pixels at a zoom of 1. */
function Diagram({ zoom }: { zoom: number }) {
    const units = [...Array(24).keys()].map(i => ({ i, x: 40 + i % 6 * 190, y: 40 + Math.floor(i / 6) * 170 }));
    return (
        <svg width={1200 * zoom} height={720 * zoom} viewBox="0 0 1200 720"
             style={{ display: 'block', outline: '1px dotted #8c959f', outlineOffset: -1 }}>
            {units.map(({ i, x, y }) =>
                <g key={i} stroke="#afb8c1" strokeWidth={2}>
                    {i % 6 < 5 && <line x1={x + 120} y1={y + 30} x2={x + 190} y2={y + 30}/>}
                    {i < 18 && <line x1={x + 60} y1={y + 60} x2={x + 60} y2={y + 170}/>}
                </g>)}
            {units.map(({ i, x, y }) =>
                <g key={i}>
                    <rect x={x} y={y} width={120} height={60} rx={4} fill="#f6f8fa" stroke="#0b63c5"/>
                    <text x={x + 60} y={y + 35} textAnchor="middle" fontSize={14}>Unit {i + 1}</text>
                </g>)}
        </svg>
    );
}

const SplitPaneDemo = reactive(function SplitPaneDemo() {
    const treeWidth = useHeldState(180), message = useHeldState('');
    return (
        <c.FlexCol gap={12}>
            <span>
                One pane has a size and the other takes the rest. Drag a separator, or focus it and press arrow keys.
            </span>
            <c.FlexCol style={{ ...frame, height: 320 }}>
                <c.SplitPane left={{ size: treeWidth, minSize: 80 }}>
                    <Panel color="#dbeafe">Tree, {Math.round(treeWidth.get())}px wide</Panel>
                    <c.SplitPane bottom={{ size: 130, minSize: 30 }}>
                        <Panel color="#dcfce7">Details</Panel>
                        <Panel color="#fef3c7">Log, at least 30px tall</Panel>
                    </c.SplitPane>
                </c.SplitPane>
            </c.FlexCol>
            <span>
                Both panes have preferred sizes (480px and 420px). When both fit, the pane you clicked last keeps its
                size and the other takes the rest; when they do not, they overlap, with that pane on top.
            </span>
            <c.FlexCol style={{ ...frame, height: 240 }}>
                <c.SplitPane left={{ size: 480, minSize: 120 }} right={{ size: 420, minSize: 120 }}>
                    <Panel color="#fce7f3">
                        Chat
                        <e.TextBox label="Message" labelPlacement="top" value={message}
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
        <c.FlexRow gap={16} style={{ alignItems: 'start' }}>
            <c.FlexCol style={{ height: 180, width: 240 }}>
                <c.Scroller sizing="fit" style={frame} adornments={[{ at: 'right-top', content: <m.VScrollBar/> }]}>
                    {[...Array(lines.get()).keys()].map(i =>
                        <div key={i} style={{ padding: '2px 8px' }}>Line {i + 1}</div>)}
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
