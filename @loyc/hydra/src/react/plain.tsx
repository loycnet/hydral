import { lazyWidget, setRegistryDefaults } from './registry.js';

// `import '@loyc/hydra/react/plain'` provides every "plain" widget (made of other widgets) that a
// head does not provide, each loaded when it first renders, so that web bundlers put each one in a
// chunk of its own. React Native's Metro bundles them all; there, import the module of each
// widget used instead, such as `@loyc/hydra/react/dateBox`.

// These re-exports bring each module's entry of `Editors` to the code that imports this module.
export type { PlainDateBox } from './dateBox.js';
export type { PlainTimeBox } from './timeBox.js';
export type { PlainDateTimeBox } from './dateTimeBox.js';

setRegistryDefaults({
    e: {
        DateBox: lazyWidget(() => import('./dateBox.js').then(module => module.PlainDateBox)),
        TimeBox: lazyWidget(() => import('./timeBox.js').then(module => module.PlainTimeBox)),
        DateTimeBox: lazyWidget(() => import('./dateTimeBox.js').then(module => module.PlainDateTimeBox)),
    },
});
