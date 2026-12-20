import { mobxReactivityAdapter } from '@holders/core/mobx';
import { initUi, installReactivityAdapter, plainReactivityAdapter } from '@holders/core/react';
import { act, cleanup, render } from '@testing-library/react';
import { observable, runInAction } from 'mobx';
import { afterEach, expect, test } from 'vitest';

import { ModelView } from '../demo/ModelView.js';
import { htmlHead } from './head.js';

afterEach(() => {
    cleanup();
    installReactivityAdapter(plainReactivityAdapter);
});

test('Regression_2026_12_20: the shared demo model display follows observable changes', () => {
    initUi({ heads: htmlHead, reactivity: mobxReactivityAdapter });
    const model = observable({ name: 'Tank 7' });
    const { container } = render(<ModelView model={model}/>);
    expect(container.textContent).toContain('Tank 7');
    act(() => runInAction(() => { model.name = 'Tank 8'; }));
    expect(container.textContent).toContain('Tank 8');
});
