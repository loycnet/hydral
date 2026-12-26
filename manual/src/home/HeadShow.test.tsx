import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import type { HeadDemoProps } from '../components/HeadDemo';
import { HeadShow } from './HeadShow';
import { lairState } from './lair/lairState';
import { LoadQueue } from './loadQueue';

const harness = vi.hoisted(() => ({
    heads: new Map<string, HeadDemoProps>(),
    resize: undefined as ((entries: unknown[]) => void) | undefined,
    intersect: undefined as ((entries: unknown[]) => void) | undefined,
    reducedMotion: false,
}));
vi.mock('@docusaurus/theme-common', () => ({ useColorMode: () => ({ colorMode: 'dark' }) }));
vi.mock('../components/HeadDemo', () => ({
    HeadDemo: (props: HeadDemoProps) => {
        harness.heads.set(props.head, props);
        return <input aria-label={`${props.head} editor`}/>;
    },
}));

beforeEach(() => {
    vi.useFakeTimers();
    harness.heads.clear();
    harness.reducedMotion = false;
    vi.stubGlobal('matchMedia', () => ({
        matches: harness.reducedMotion, addEventListener() {}, removeEventListener() {},
    }));
    vi.stubGlobal('ResizeObserver', class {
        constructor(callback: (entries: unknown[]) => void) { harness.resize = callback; }
        observe() {}
        disconnect() {}
    });
    vi.stubGlobal('IntersectionObserver', class {
        constructor(callback: (entries: unknown[]) => void) { harness.intersect = callback; }
        observe() {}
        disconnect() {}
    });
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
});
afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

test('a head stays for ten seconds after it gets the focus, and the focus then moves to the picker', () => {
    const view = showPanel();
    advance(3_000);
    act(() => view.getByLabelText('html editor').focus());
    advance(8_000);
    act(() => harness.heads.get('3d')?.onShown?.());
    advance(1_900);
    expect(view.getByLabelText('html editor')).toBe(document.activeElement);
    advance(200);
    advance(1_200);
    expect(view.queryByLabelText('html editor')).toBeNull();
    expect(document.activeElement?.closest('[role=group]')).toBeTruthy();
});

test('Regression_2026_12_2: hidden tabs stop measurements and defer rotation after returning', () => {
    const view = showPanel();
    advance(3_000);
    act(() => harness.heads.get('3d')?.onShown?.());
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    fireEvent(document, new Event('visibilitychange'));
    const history = lairState.get().history;
    advance(10_000);
    expect(lairState.get().history).toBe(history);
    expect(view.getByLabelText('html editor')).toBeTruthy();
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
    fireEvent(document, new Event('visibilitychange'));
    advance(4_000);
    expect(view.getByLabelText('html editor')).toBeTruthy();
});

test('Regression_2026_12_3: input during a wipe keeps the current head for ten seconds', () => {
    const view = showPanel();
    advance(3_000);
    act(() => harness.heads.get('3d')?.onShown?.());
    advance(2_100);
    fireEvent.input(view.getByLabelText('html editor'));
    advance(9_000);
    expect(view.getByLabelText('html editor')).toBeTruthy();
    advance(1_200);
    advance(1_200);
    expect(view.queryByLabelText('html editor')).toBeNull();
});

test('a chosen head wipes in three times as fast', () => {
    const view = showPanel();
    fireEvent.click(view.getByText('Terminal'));
    act(() => harness.heads.get('terminal')?.onShown?.());
    advance(100);
    advance(300);
    expect(view.getByLabelText('html editor')).toBeTruthy();
    advance(100);
    expect(view.queryByLabelText('html editor')).toBeNull();
});

test('Regression_2026_12_4: reduced motion pauses autoplay and makes a chosen switch immediate', () => {
    harness.reducedMotion = true;
    const view = showPanel();
    advance(6_000);
    expect(harness.heads.has('3d')).toBe(false);
    fireEvent.click(view.getByRole('button', { name: /^3D$/ }));
    act(() => harness.heads.get('3d')?.onShown?.());
    advance(200);
    advance(1);
    expect(view.queryByLabelText('html editor')).toBeNull();
});

test('Regression_2026_12_6: resizing cancels a wipe until the new layout has rendered', () => {
    const view = showPanel();
    advance(3_000);
    act(() => harness.heads.get('3d')?.onShown?.());
    advance(2_100);
    act(() => harness.resize?.([{ contentRect: { width: 820, height: 620 } }]));
    advance(2_000);
    expect(view.getByLabelText('html editor')).toBeTruthy();
    act(() => harness.heads.get('3d')?.onShown?.());
    advance(200);
    advance(1_200);
    expect(view.queryByLabelText('html editor')).toBeNull();
});

test('Regression_2026_12_7: pause cancels an active wipe, and unmount stops all measurements', () => {
    const view = showPanel();
    advance(3_000);
    act(() => harness.heads.get('3d')?.onShown?.());
    advance(2_100);
    fireEvent.click(view.getByRole('button', { name: 'Stop switching heads' }));
    advance(12_000);
    expect(view.getByLabelText('html editor')).toBeTruthy();
    view.unmount();
    const history = lairState.get().history;
    advance(10_000);
    expect(lairState.get().history).toBe(history);
    expect(vi.getTimerCount()).toBe(0);
});

test('Regression_2026_12_8: edits in portaled widgets also postpone replacement', () => {
    const view = showPanel();
    advance(3_000);
    act(() => harness.heads.get('3d')?.onShown?.());
    advance(2_100);
    act(() => harness.heads.get('html')?.shared?.set('prey', 'Goats'));
    advance(9_000);
    expect(view.getByLabelText('html editor')).toBeTruthy();
    advance(1_200);
    advance(1_200);
    expect(view.queryByLabelText('html editor')).toBeNull();
});

test('the next head does not load until the rest of the page has', () => {
    const queue = new LoadQueue(['panel', 'hydra']);
    const view = showPanel(queue);
    act(() => harness.heads.get('html')?.onShown?.());
    advance(6_000);
    expect(harness.heads.has('3d')).toBe(false);
    // The reader need not wait
    fireEvent.click(view.getByText('Terminal'));
    expect(harness.heads.get('terminal')).toBeTruthy();
    fireEvent.click(view.getByText('HTML'));
    queue.finish('hydra');
    advance(12_000);
    expect(harness.heads.has('3d')).toBe(true);
});

function showPanel(queue = new LoadQueue([])) {
    const view = render(<HeadShow queue={queue}/>);
    act(() => {
        harness.resize?.([{ contentRect: { width: 800, height: 600 } }]);
        harness.intersect?.([{ isIntersecting: true }]);
    });
    return view;
}

function advance(milliseconds: number) {
    act(() => vi.advanceTimersByTime(milliseconds));
}
