import CodeBlock from '@theme-original/CodeBlock';
import type { Props } from '@theme/CodeBlock';
import type { ReactNode } from 'react';

import { EditorLookPicker } from '../../components/EditorLookPicker';
import { Playground } from '../../components/Playground';
import { PropsTable } from '../../components/PropsTable';
import { expandExample } from '../../exampleCode';
import type { HeadName } from '../../heads';

/** Shows a code block marked `tsx demo` as a live example, and others as usual. These options can
 *  follow `demo`: `height=300` for the least height of the result, in pixels, `max-width=480` for
 *  its greatest width, `code-below` to show the code at first, `head=custom` for the head to show at
 *  first, and `file`, which only scripts/includeExamples.ts uses. */
export default function DemoOrCodeBlock(p: Props): ReactNode {
    // scripts/generatePages.mts writes these two
    if (p.metastring === 'editor-look')
        return <EditorLookPicker/>;
    if (typeof p.children === 'string' && p.metastring === 'props-table')
        return <PropsTable {...JSON.parse(p.children)}/>;
    if (typeof p.children !== 'string' || !/^demo\b/.test(p.metastring ?? ''))
        return <CodeBlock {...p}/>;
    return <Playground code={expandExample(p.children)} height={getNumber('height')} maxWidth={getNumber('max-width')}
                       codeBelow={/\bcode-below\b/.test(p.metastring!)}
                       head={/\bhead=(\w+)/.exec(p.metastring!)?.[1] as HeadName | undefined}/>;

    function getNumber(option: string): number | undefined {
        const digits = new RegExp(`\\b${option}=(\\d+)`).exec(p.metastring!)?.[1];
        return digits ? Number(digits) : undefined;
    }
}
