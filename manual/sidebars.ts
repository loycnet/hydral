import type { SidebarsConfig } from '@docusaurus/plugin-content-docs';

export default {
    manual: [
        'index',
        'getting-started',
        { type: 'category', label: 'API reference', link: { type: 'doc', id: 'api/index' },
          // Written by docusaurus-plugin-typedoc
          items: require('./docs/api/typedoc-sidebar.cjs') },
    ],
} satisfies SidebarsConfig;
