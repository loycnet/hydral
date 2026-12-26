import { lazyWidget, setRegistryDefaults } from '../framework/registry.js';

// `import '@loyc/hydral/react/plain'` provides every "plain" widget (made of other widgets) that a
// head does not provide, each loaded when it first renders, so that web bundlers put each one in a
// chunk of its own. React Native's Metro bundles them all; there, import the module of each
// widget used instead, such as `@loyc/hydral/react/dateBox`.

// These re-exports bring each module's entry of `Editors` to the code that imports this module.
export type { PlainDateBox } from './dateBox.js';
export type { PlainTimeBox } from './timeBox.js';
export type { PlainDateTimeBox } from './dateTimeBox.js';
export type { PlainPresetColors } from './presetColors.js';
export type { PlainColorWheel } from './colorWheel.js';
export type { PlainColorBar } from './colorBar.js';
export type { PlainColorChoice } from './colorChoice.js';
export type { PlainColorSelect } from './colorSelect.js';

setRegistryDefaults({
    e: {
        DateBox: lazyWidget(() => import('./dateBox.js').then(module => module.PlainDateBox)),
        TimeBox: lazyWidget(() => import('./timeBox.js').then(module => module.PlainTimeBox)),
        DateTimeBox: lazyWidget(() => import('./dateTimeBox.js').then(module => module.PlainDateTimeBox)),
        PresetColors: lazyWidget(() => import('./presetColors.js').then(module => module.PlainPresetColors)),
        ColorWheel: lazyWidget(() => import('./colorWheel.js').then(module => module.PlainColorWheel)),
        ColorBar: lazyWidget(() => import('./colorBar.js').then(module => module.PlainColorBar)),
        ColorChoice: lazyWidget(() => import('./colorChoice.js').then(module => module.PlainColorChoice)),
        ColorSelect: lazyWidget(() => import('./colorSelect.js').then(module => module.PlainColorSelect)),
    },
});
