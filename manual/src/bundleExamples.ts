import type { Head } from '@loyc/hydral/react';

// The examples whose bundles scripts/measureBundles.ts measures, and that docs/minimizing-bundle-size.mdx shows

/** The widgets that an app gives to `initUi`, by registry. */
type WidgetNames = { [R in 'e' | 'c' | 'm']?: readonly (keyof NonNullable<Head[R]>)[] } & {
    /** Whether the example needs `htmlStyles`, for nested styles. */
    hasNestedStyles?: true;
};

/** The widgets of `htmlHead` that each example needs, by the name of its component, which is in one of
 *  the manual's pages (or for HydraForm, the homepage's): those it uses, and those that they use. */
export const bundleExamples = {
    SignUpForm: { e: ['CheckBox', 'TextBox'], c: ['FlexCol'], m: ['Button', 'FieldEditorFrame'] },
    HydraForm: { e: ['SegmentedControl', 'Slider', 'Switch', 'TextBox'], c: ['FlexCol'], m: ['Button', 'FieldEditorFrame'] },
    TankPanel: {
        e: ['NumberBox', 'SegmentedControl', 'Select', 'Slider', 'Switch', 'TextBox'],
        c: ['FlexCol', 'FlexRow', 'GroupBox', 'Tabs', 'TabPanels'],
        m: ['Button', 'FieldEditorFrame', 'InfoTip', 'ProgressBar', 'Span', 'StepperButtons', 'Svg', 'TabStrip'],
        hasNestedStyles: true,
    },
    TankTable: {
        e: ['ListBox', 'NumberBox', 'Select', 'Slider', 'Switch', 'TextBox'],
        c: ['Div', 'FlexCol', 'FlexRow', 'Popup', 'Scroller'],
        m: ['Button', 'Draggable', 'FieldEditorFrame', 'HScrollBar', 'Icon', 'ProgressBar', 'Span', 'StepperButtons', 'Svg',
            'VScrollBar'],
    },
} satisfies Record<string, WidgetNames>;

export type BundleExampleName = keyof typeof bundleExamples;

/** Gets the main module of an app that shows an example: with only the widgets that it needs, or
 *  with a whole head. */
export function getMainModule(name: BundleExampleName, heads: 'widgets' | 'partial' | 'htmlHead' | 'htmlLazyHead'
                              = 'widgets'): string {
    const { e = [], c = [], m = [], hasNestedStyles }: WidgetNames = bundleExamples[name];
    const isDrawing = m.includes('Svg');
    const partial = heads === 'partial';
    const imports = partial ? [...e, ...c, ...m, ...hasNestedStyles ? ['Styles'] : []]
        : heads !== 'widgets' ? [heads]
        : [...e, ...c, ...m, ...isDrawing ? ['htmlSvg'] : [], ...hasNestedStyles ? ['htmlStyles'] : []];
    const widgets = `const widgets = {
    e: { ${e.join(', ')} },
    c: { ${c.join(', ')} },
    m: { ${m.join(', ')} },${isDrawing ? '\n    s: htmlSvg,' : ''}
    rendersHtml: true,
};
`;
    return `import { initUi, simpleReactivityAdapter } from '@loyc/hydral/react';
import { ${imports.sort().join(', ')} } from '@loyc/hydral-html${partial ? '/partial-heads' : ''}';
import { createRoot } from 'react-dom/client';
import { ${name} } from './${name}';

${heads === 'widgets' ? widgets : ''}initUi({ heads: ${
        partial ? `[${imports.join(', ')}]`
            : heads === 'widgets' && hasNestedStyles ? '[widgets, htmlStyles]' : heads
    }, reactivity: simpleReactivityAdapter });
createRoot(document.getElementById('root')!).render(<${name}/>);
`;
}
