import useBaseUrl from '@docusaurus/useBaseUrl';
import { useColorMode } from '@docusaurus/theme-common';
import Layout from '@theme/Layout';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

type WebDemo = typeof import('../../../demo/web/mount');

/** The demo that `npm run demo` shows, which switches between the heads itself. */
export default function DemoPage(): ReactNode {
    return (
        <Layout title="Demo" description="Nearly every Hydral widget, in six heads that share their state" noFooter>
            <Demo/>
        </Layout>
    );
}

function Demo(): ReactNode {
    const element = useRef<HTMLDivElement>(null);
    const [demo, setDemo] = useState<WebDemo>(), [error, setError] = useState<string>();
    const url = useBaseUrl('/heads/demo/index.js'), isDark = useColorMode().colorMode === 'dark';
    useEffect(() => {
        import(/* webpackIgnore: true */ url).then(setDemo, e => setError(`Could not load the demo: ${e}`));
    }, [url]);
    useEffect(() => demo?.setDark(isDark), [demo, isDark]);
    useEffect(() => demo?.mountWebDemo(element.current!), [demo]);
    return <>
        {error && <p role="alert">{error}</p>}
        <div ref={element} style={{
            '--demo-height': 'calc(100vh - var(--ifm-navbar-height))', minHeight: 'var(--demo-height)',
            font: '15px/1.4 system-ui, sans-serif',
        } as CSSProperties}/>
    </>;
}
