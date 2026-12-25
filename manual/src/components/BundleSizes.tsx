import CodeBlock from '@theme/CodeBlock';
import type { ReactNode } from 'react';

import { getMainModule, type BundleExampleName } from '../bundleExamples';
import sizes from '../bundleSizes.json';

const rows: { name: BundleExampleName; about: string }[] = [
    { name: 'SignUpForm', about: 'Sign-up form: a text box, a check box and a button' },
    { name: 'HydraForm', about: 'The form on the homepage: a text box, a slider, a switch and two kinds of buttons' },
    { name: 'TankPanel', about: 'Tank panel: tabs, numbers with units, a chart and styles of its own' },
    { name: 'TankTable', about: 'Tank table: a sortable tree of rows with editors and charts in its cells' },
];

/** The table of the sizes in bundleSizes.json. */
export default function BundleSizes(): ReactNode {
    return (
        <>
            <table>
                <thead>
                    <tr>
                        <th>Example</th><th>Only its widgets</th><th>Partial heads</th>
                        <th><code>htmlLazyHead</code></th><th><code>htmlHead</code></th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map(({ name, about }) => {
                        const { widgets, partial, htmlHead, htmlLazyHead } = sizes.examples[name];
                        return (
                            <tr key={name}>
                                <td>{about}</td>
                                <td><strong>{formatKiB(widgets)}</strong></td>
                                <td>{formatKiB(partial)}</td>
                                <td>{formatKiB(htmlLazyHead.first)}, then {formatKiB(htmlLazyHead.later)}</td>
                                <td>{formatKiB(htmlHead)}</td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
            <p>React itself is {formatKiB(sizes.react)}, and datatable-tree, which the table uses,
                is {formatKiB(sizes.datatableTree)}.</p>
        </>
    );
}

/** The main module of an example's app, which gives `initUi` only the widgets that it needs. */
export function MainModule({ name }: { name: BundleExampleName }): ReactNode {
    return <CodeBlock language="tsx" title="main.tsx">{getMainModule(name)}</CodeBlock>;
}

export function formatKiB(bytes: number): string {
    return `${(bytes / 1024).toFixed(1)} KiB`;
}
