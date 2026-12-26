import type { SidebarsConfig } from '@docusaurus/plugin-content-docs';

// Written by scripts/generatePages.mts and docusaurus-plugin-typedoc
const { components, functions } = require('./generated/sidebar.json');
const api: ApiCategory[] = require('./docs/api/typedoc-sidebar.cjs');

export default {
    manual: [
        'index',
        'getting-started',
        'why-hydral-is-awesome',
        { type: 'category', label: 'Components', collapsed: false, items: components },
        { type: 'category', label: 'Building apps', collapsed: false, items: [
            'guides/holders',
            'guides/validation-units-reactivity',
            'guides/lists',
            'guides/events-and-svg',
            'icons',
            'guides/styling',
            'guides/customizing-widgets',
            'guides/translation',
            'guides/head-neutral',
            'third-party-components',
            'minimizing-bundle-size',
            'pitfalls',
        ] },
        { type: 'category', label: 'Extending Hydral', items: [
            'extending/writing-components',
            'extending/building-heads',
        ] },
        'packages',
        { type: 'category', label: 'Functions', items: functions },
        { type: 'category', label: 'Full API', link: { type: 'doc', id: 'api/index' },
          items: api.sort((a, b) => getModuleRank(a) - getModuleRank(b)) },
    ],
} satisfies SidebarsConfig;

interface ApiCategory {
    type: 'category';
    label: string;
    items: (ApiCategory | { type: 'doc'; id: string; label: string })[];
}

function getModuleRank({ label }: ApiCategory): number {
    return ['@loyc/hydral/react', '@loyc/hydral', '@loyc/hydral/css', '@loyc/hydral/mobx', '@loyc/hydral/impl']
        .indexOf(label) >>> 0;
}
