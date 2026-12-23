import CodeBlock from '@theme-original/CodeBlock';
import type { Props } from '@theme/CodeBlock';
import type { ReactNode } from 'react';

import { LabelPlacementPicker } from '../../components/LabelPlacementPicker';
import { Playground } from '../../components/Playground';
import { PropsTable } from '../../components/PropsTable';
import { expandExample } from '../../exampleCode';

/** Shows a code block marked `tsx demo` as a live example, and others as usual. These options can
 *  follow `demo`: `height=300` for the least height of the result, in pixels, `code-below` to
 *  show the code at first, and `file`, which only scripts/includeExamples.ts uses. */
export default function DemoOrCodeBlock(p: Props): ReactNode {
    // scripts/generatePages.mts writes these two
    if (p.metastring === 'label-placement')
        return <LabelPlacementPicker/>;
    if (typeof p.children === 'string' && p.metastring === 'props-table')
        return <PropsTable {...JSON.parse(p.children)}/>;
    if (typeof p.children !== 'string' || !/^demo\b/.test(p.metastring ?? ''))
        return <CodeBlock {...p}/>;
    const height = /\bheight=(\d+)/.exec(p.metastring!)?.[1];
    return <Playground code={expandExample(p.children)} height={height ? Number(height) : undefined}
                       codeBelow={/\bcode-below\b/.test(p.metastring!)}/>;
}
