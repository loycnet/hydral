import type { Options as PresetOptions, ThemeConfig } from '@docusaurus/preset-classic';
import type { Config } from '@docusaurus/types';
import { themes } from 'prism-react-renderer';

export default {
    title: 'Hydral',
    tagline: 'A multi-headed React UI toolkit',
    favicon: 'favicon.svg',
    url: 'https://hydral.loyc.net',
    baseUrl: '/',
    organizationName: 'loycnet',
    projectName: 'hydral',
    onBrokenLinks: 'throw',
    future: {
        // Among other things, this puts the site's rules in CSS layers that come before the heads', so
        // that its styles for buttons, tables and so on do not override those of the examples' widgets
        v4: true,
        faster: true,
    },
    // Reads .md files as Markdown, not MDX, since doc comments contain braces and tags
    markdown: { format: 'detect' },
    staticDirectories: ['static', 'generated/static'],
    presets: [['classic', {
        docs: { routeBasePath: '/', sidebarPath: './sidebars.ts' },
        blog: false,
        theme: { customCss: './src/css/custom.css' },
    } satisfies PresetOptions]],
    plugins: [['docusaurus-plugin-typedoc', {
        entryPoints: ['index', 'react/index', 'impl', 'css/index', 'mobx']
            .map(name => `../@loyc/hydral/src/${name}.ts`),
        tsconfig: '../@loyc/hydral/tsconfig.json',
        plugin: ['./scripts/nameModules.mjs'],
        out: 'docs/api',
        readme: './src/api-overview.md',
        mergeReadme: true,
        excludeExternals: true,
        excludePrivate: true,
        excludeInternal: true,
        disableSources: true,
        // For sidebars.ts
        sidebar: { autoConfiguration: true, pretty: true },
        pageTitleTemplates: { member: '{name}' },
        parametersFormat: 'table',
        interfacePropertiesFormat: 'table',
        expandObjects: true,
    }]],
    themeConfig: {
        // The picture that links to the site show
        image: 'social.png',
        colorMode: { respectPrefersColorScheme: true },
        navbar: {
            title: 'Hydral',
            items: [
                { type: 'docSidebar', sidebarId: 'manual', label: 'Manual' },
                { to: '/playground', label: 'Playground' },
                { to: '/demo', label: 'Demo' },
                { href: 'https://github.com/loycnet/hydral', label: 'GitHub', position: 'right' },
            ],
        },
        prism: { theme: themes.github, darkTheme: themes.vsDark },
    } satisfies ThemeConfig,
} satisfies Config;
