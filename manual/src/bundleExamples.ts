import type { Head } from '@loyc/hydra/react';

// The examples whose bundles scripts/measureBundles.ts measures, and that docs/bundle-size.mdx shows

/** The widgets that an app gives to `initUi`, by registry. */
type WidgetNames = { [R in 'e' | 'c' | 'm']?: readonly (keyof NonNullable<Head[R]>)[] } & {
    /** Whether the example needs `htmlStyles`, for nested styles. */
    hasNestedStyles?: true;
};

/** The widgets of `htmlHead` that each example needs, by the name of its component, which is in one of
 *  the manual's pages (or for HydraForm, the homepage's): those it uses, and those that they use. */
export const bundleExamples = {
    SignUpForm: { e: ['CheckBox', 'TextBox'], c: ['FlexCol'], m: ['Button', 'Field'] },
    HydraForm: { e: ['SegmentedControl', 'Slider', 'Switch', 'TextBox'], c: ['FlexCol'], m: ['Button', 'Field'] },
    TankPanel: {
        e: ['NumberBox', 'SegmentedControl', 'Select', 'Slider', 'Switch', 'TextBox'],
        c: ['FlexCol', 'FlexRow', 'GroupBox', 'Tabs', 'TabPanels'],
        m: ['Button', 'Field', 'InfoTip', 'ProgressBar', 'Span', 'StepperButtons', 'Svg', 'TabStrip'],
        hasNestedStyles: true,
    },
    TankTable: {
        e: ['ListBox', 'NumberBox', 'Select', 'Slider', 'Switch', 'TextBox'],
        c: ['Div', 'FlexCol', 'FlexRow', 'Popup', 'Scroller'],
        m: ['Button', 'Draggable', 'Field', 'HScrollBar', 'Icon', 'ProgressBar', 'Span', 'StepperButtons', 'Svg',
            'VScrollBar'],
    },
} satisfies Record<string, WidgetNames>;

export type BundleExampleName = keyof typeof bundleExamples;

/** Gets the main module of an app that shows an example: with only the widgets that it needs, or
 *  with all of `htmlHead`. */
export function getMainModule(name: BundleExampleName, hasWholeHead = false): string {
    const { e, c, m, hasNestedStyles }: WidgetNames = bundleExamples[name];
    const registries = Object.entries({ e, c, m }).filter(entry => entry[1]?.length);
    const isDrawing = !!m?.includes('Svg');
    const names = hasWholeHead ? ['htmlHead']
        : [...new Set(registries.flatMap(entry => entry[1] ?? [])), ...isDrawing ? ['htmlSvg'] : [], ...hasNestedStyles ? ['htmlStyles'] : []];
    const widgets = [...registries.map(([registry, list]) => `    ${registry}: { ${list?.join(', ')} },`),
                     ...isDrawing ? ['    s: htmlSvg,'] : [], '    rendersHtml: true,'];
    return `import { initUi, simpleReactivityAdapter } from '@loyc/hydra/react';
import { ${names.sort().join(', ')} } from '@loyc/hydra-html';
import { createRoot } from 'react-dom/client';
import { ${name} } from './${name}';

${hasWholeHead ? '' : `const widgets = {\n${widgets.join('\n')}\n};\n`}initUi({ heads: ${
        hasWholeHead ? 'htmlHead' : hasNestedStyles ? '[widgets, htmlStyles]' : 'widgets'}, reactivity: simpleReactivityAdapter });
createRoot(document.getElementById('root')!).render(<${name}/>);
`;
}
