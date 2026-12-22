import { afterEach, describe, expect, it, vi } from 'vitest';
import { PerspectiveCamera, Scene, WebGLRenderer } from 'three';

import { compileShaders } from './compileShaders';

vi.mock('three', async importOriginal => ({
    ...await importOriginal<typeof import('three')>(), WebGLRenderer: vi.fn(),
}));

afterEach(() => vi.useRealTimers());

describe('compileShaders', () => {
    it('Regression_2026_12_1 stops polling when startup is aborted', async () => {
        vi.useFakeTimers();
        const { renderer, getProgramParameter } = makeRenderer(false), controller = new AbortController();
        const work = compileShaders(renderer, new Scene(), new PerspectiveCamera(), undefined, controller.signal);
        const rejection = expect(work).rejects.toThrow('startup failed');
        controller.abort(new Error('startup failed'));
        const calls = getProgramParameter.mock.calls.length;
        await vi.runAllTimersAsync();
        await rejection;
        expect(getProgramParameter).toHaveBeenCalledTimes(calls);
        expect(vi.getTimerCount()).toBe(0);
    });

    it('Regression_2026_12_2 rejects shader errors instead of showing a blank canvas', async () => {
        const { renderer, getProgramParameter } = makeRenderer(true);
        getProgramParameter.mockImplementation((_, parameter) => parameter !== 2);
        await expect(compileShaders(renderer, new Scene(), new PerspectiveCamera()))
            .rejects.toThrow("Can't compile the hydra's shaders: shader failed");
    });

    it('Regression_2026_12_3 rejects context loss while waiting for compilation', async () => {
        vi.useFakeTimers();
        const { renderer, isContextLost } = makeRenderer(false);
        const work = compileShaders(renderer, new Scene(), new PerspectiveCamera());
        const rejection = expect(work).rejects.toThrow('WebGL context');
        isContextLost.mockReturnValue(true);
        await vi.runAllTimersAsync();
        await rejection;
        expect(vi.getTimerCount()).toBe(0);
    });
});

function makeRenderer(isReady: boolean) {
    const getProgramParameter = vi.fn((_program: WebGLProgram, _parameter: number) => isReady);
    const isContextLost = vi.fn(() => false);
    const context = {
        LINK_STATUS: 2, getProgramParameter, isContextLost,
        getExtension: vi.fn(() => ({ COMPLETION_STATUS_KHR: 1 })),
        getProgramInfoLog: vi.fn(() => 'shader failed'),
    };
    const renderer = Object.assign(new WebGLRenderer(), {
        compile: vi.fn(), getContext: vi.fn(() => context), info: { programs: [{ program: {} }] },
    });
    return { renderer, getProgramParameter, isContextLost };
}
