import { act, cleanup, render } from '@testing-library/react';
import { useRef, useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';

import { HydraScene } from './HydraScene';
import { hydraState } from './hydraState';
import { LoadQueue } from './loadQueue';

const scenes = vi.hoisted(() => ({ losses: [] as (() => void)[] }));
vi.mock('@docusaurus/theme-common', () => ({ useColorMode: () => ({ colorMode: 'dark' }) }));
vi.mock('../hydra3d', () => ({
    async mountHydraScene(_container: unknown, _state: unknown, _framing: unknown, onLost: () => void) {
        scenes.losses.push(onLost);
        return { update() {}, setFraming() {}, setProgress() {}, dispose() {} };
    },
}));

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    hydraState.set('heads', 3);
});

test('Regression_2026_12_9: the scene starts again after the browser took its graphics away', async () => {
    vi.stubGlobal('ResizeObserver', class {
        constructor(private callback: () => void) {}
        observe() { this.callback(); }
        disconnect() {}
    });
    const { container } = render(<Page/>);
    for (let count = 1; count <= 4; count++) {
        await vi.waitFor(() => expect(scenes.losses).toHaveLength(count));
        await act(async () => {}); // until the scene is in the state
        expect(container.querySelector('svg')).toBeNull();
        act(() => scenes.losses[count - 1]());
    }
    // It keeps happening, so the flat drawing is better
    expect(container.querySelector('svg')).toBeTruthy();
    expect(scenes.losses).toHaveLength(4);
    act(() => hydraState.set('heads', 0));
    expect(container.querySelector('svg')?.getAttribute('aria-label')).toContain('with 0 heads');
});

function Page() {
    const section = useRef<HTMLElement>(null), first = useRef<HTMLDivElement>(null),
        second = useRef<HTMLDivElement>(null);
    const [contents] = useState(() => [first, second] as const);
    const [queue] = useState(() => new LoadQueue(['hydra']));
    return (
        <section ref={section}>
            <HydraScene section={section} contents={contents} queue={queue}/>
            <div ref={first}/>
            <div ref={second}/>
        </section>
    );
}
