import { StyleEngine, type StyledNode } from '@holders/core/css';
import { e, m, useHeldState } from '@holders/core/react';
import { defaultSheet, getEngine } from '@holders/native';
import { useEffect, useRef, useState } from 'react';
import { Text, TextInput, View } from 'react-native';

// React Native provides performance.now(), but its types do not declare it
declare const performance: { now(): number };

// Measures what styling with StyleEngine costs, as a spike for @holders/native. When the app starts,
// it times computing the styles of the nodes of many TextBoxes, and mounting 100 TextBoxes of the
// head against 100 plain TextInputs with fixed styles, alternating the two several times. It shows
// the results and logs them with the prefix HOLDERS_BENCH, for `adb logcat`.

const fieldCount = 100, rounds = 4;

type Arm = 'holders' | 'plain';

/** Time spent in the head's `computeStyle` calls, and their number, since the last reset. */
const styling = { ms: 0, calls: 0 };

/** Displays style-computation timings and alternating mount timings on the running device. */
export function Benchmark() {
    const [report, setReport] = useState<string[]>([]);
    const [arm, setArm] = useState<{ arm: Arm; start: number } | undefined>();
    const [results] = useState<Record<Arm, number[]>>({ holders: [], plain: [] });
    const [styleTimes] = useState<string[]>([]);
    const pending = useRef<{ timer?: ReturnType<typeof setTimeout>; frame?: number }>({});
    useEffect(() => {
        const stopCounting = countStyling();
        pending.current.timer = setTimeout(() => {
            const lines = measureStyleEngine();
            lines.forEach(line => console.log('HOLDERS_BENCH ' + line));
            setReport(lines);
            setArm({ arm: 'plain', start: performance.now() });
        }, 1000);
        return () => {
            clearTimeout(pending.current.timer);
            if (pending.current.frame !== undefined)
                cancelAnimationFrame(pending.current.frame);
            stopCounting();
        };
    }, []);
    // Runs after each arm's fields are committed: records the time, then starts the next arm
    useEffect(() => {
        if (arm) {
            pending.current.frame = requestAnimationFrame(() => {
                results[arm.arm].push(performance.now() - arm.start);
                if (arm.arm === 'holders')
                    styleTimes.push(`${styling.calls} calls, ${styling.ms.toFixed(1)} ms`);
                setArm(undefined);
                const done = results.holders.length >= rounds;
                pending.current.timer = setTimeout(() => {
                    if (done) {
                        const lines = (['plain', 'holders'] as const).map(name => `mount ${fieldCount} ${name} `
                            + `fields: ${results[name].map(ms => ms.toFixed(1)).join(', ')} ms`);
                        lines.push(`computeStyle while mounting holders fields: ${styleTimes.join('; ')}`);
                        lines.forEach(line => console.log('HOLDERS_BENCH ' + line));
                        setReport(r => [...r, ...lines]);
                    } else {
                        Object.assign(styling, { ms: 0, calls: 0 });
                        setArm({ arm: arm.arm === 'plain' ? 'holders' : 'plain', start: performance.now() });
                    }
                }, 300);
            });
        }
    }, [arm, results]);
    return (
        <View style={{ gap: 4, marginTop: 16 }}>
            <m.Span style={{ fontWeight: 700 }}>Benchmark</m.Span>
            {report.map((line, i) => <m.Span key={i} style={{ fontSize: 13 }}>{line}</m.Span>)}
            {arm?.arm === 'holders' && <HoldersFields/>}
            {arm?.arm === 'plain' && <PlainFields/>}
        </View>
    );
}

function HoldersFields() {
    const value = useHeldState('text');
    return <>{Array.from({ length: fieldCount }, (_, i) => <e.TextBox key={i} label={`Field ${i}`} value={value}/>)}</>;
}

function PlainFields() {
    const [value, setValue] = useState('text');
    return <>{Array.from({ length: fieldCount }, (_, i) =>
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ width: 120, color: '#656d76', fontSize: 16 }}>Field {i}</Text>
            <View style={{ flex: 1, minHeight: 44, borderWidth: 1, borderColor: '#afb8c1', borderRadius: 6 }}>
                <TextInput value={value} onChangeText={setValue}
                           style={{ flex: 1, paddingHorizontal: 10, color: '#1f2328', fontSize: 16 }}/>
            </View>
        </View>)}</>;
}

/** Times creating an engine, and computing the styles of the 7 nodes of each of 200 TextBoxes. */
function measureStyleEngine(): string[] {
    let start = performance.now();
    const engine = new StyleEngine([defaultSheet]);
    const createMs = performance.now() - start;
    const nodeCount = 200 * 7;
    start = performance.now();
    for (let i = 0; i < 200; i++) {
        const root: StyledNode = { type: 'TextBox', states: new Set(['label-left']), style: { extends: ['Field'] } };
        const rootStyle = engine.computeStyle(root);
        const line: StyledNode = { part: 'line', parent: root }, lineStyle = engine.computeStyle(line, rootStyle);
        const label: StyledNode = { part: 'label', parent: line };
        engine.computeStyle(label, lineStyle);
        const control: StyledNode = { part: 'control', parent: line };
        const controlStyle = engine.computeStyle(control, lineStyle);
        const frame: StyledNode = { part: 'frame', parent: control };
        const frameStyle = engine.computeStyle(frame, controlStyle);
        const input: StyledNode = { part: 'input', parent: frame }, inputStyle = engine.computeStyle(input, frameStyle);
        engine.computeStyle({ part: 'placeholder', parent: input }, inputStyle);
    }
    const computeMs = performance.now() - start;
    const microseconds = (computeMs * 1000 / nodeCount).toFixed(0);
    return [`create engine: ${createMs.toFixed(1)} ms`,
            `compute ${nodeCount} node styles: ${computeMs.toFixed(1)} ms (${microseconds} µs each)`];
}

/** Counts the head's `computeStyle` calls and time in `styling`, and returns a function to stop. */
function countStyling() {
    const engine = getEngine(), computeStyle = engine.computeStyle;
    engine.computeStyle = (...args) => {
        const start = performance.now();
        try {
            return computeStyle.apply(engine, args);
        } finally {
            styling.ms += performance.now() - start;
            styling.calls++;
        }
    };
    return () => { engine.computeStyle = computeStyle; };
}
