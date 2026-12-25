import type { SidebarsConfig } from '@docusaurus/plugin-content-docs';

// Written by scripts/generatePages.mts and docusaurus-plugin-typedoc
const { components, guides, functions } = require('./generated/sidebar.json');
const api: ApiCategory[] = require('./docs/api/typedoc-sidebar.cjs');

export default {
    manual: [
        'index',
        'getting-started',
        'why-hydral-is-awesome',
        'third-party-components',
        'minimizing-bundle-size',
        'packages',
        'pitfalls',
        { type: 'category', label: 'Components', collapsed: false, items: components },
        { type: 'category', label: 'Guides', items: guides },
        { type: 'category', label: 'Functions', items: functions },
        { type: 'category', label: 'Full API', link: { type: 'doc', id: 'api/index' },
          items: api.sort((a, b) => getModuleRank(a) - getModuleRank(b)).map(removeHeadTypes) },
    ],
} satisfies SidebarsConfig;

interface ApiCategory {
    type: 'category';
    label: string;
    items: (ApiCategory | { type: 'doc'; id: string; label: string })[];
}

function getModuleRank({ label }: ApiCategory): number {
    return ['@loyc/hydral/react', '@loyc/hydral'].indexOf(label) >>> 0;
}

/** Removes the types that only let heads add props, such as `ButtonExtras` and `FullButtonProps`. */
function removeHeadTypes(category: ApiCategory): ApiCategory {
    return { ...category, items: category.items
        .filter(item => item.type === 'category' || !/^Full[A-Z]\w+Props$|\wExtras$/.test(item.label))
        .map(item => item.type === 'category' ? removeHeadTypes(item) : item) };
}
