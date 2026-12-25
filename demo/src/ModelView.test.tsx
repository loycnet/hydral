import { mobxReactivityAdapter } from '@loyc/hydral/mobx';
import { dummyReactivityAdapter, installReactivityAdapter } from '@loyc/hydral';
import { initUi } from '@loyc/hydral/react';
import { htmlHead } from '@loyc/hydral-html';
import { act, cleanup, render } from '@testing-library/react';
import { observable, runInAction } from 'mobx';
import { afterEach, expect, test } from 'vitest';

import { ModelView } from './ModelView.js';

afterEach(() => {
    cleanup();
    installReactivityAdapter(dummyReactivityAdapter);
});

test('Regression_2026_12_20: the shared demo model display follows observable changes', () => {
    initUi({ heads: htmlHead, reactivity: mobxReactivityAdapter });
    const model = observable({ name: 'Tank 7' });
    const { container } = render(<ModelView model={model}/>);
    expect(container.textContent).toContain('Tank 7');
    act(() => runInAction(() => { model.name = 'Tank 8'; }));
    expect(container.textContent).toContain('Tank 8');
});
