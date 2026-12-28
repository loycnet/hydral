import '@fontsource-variable/commissioner/flar.css';
import Head from '@docusaurus/Head';
import Link from '@docusaurus/Link';
import { HtmlClassNameProvider } from '@docusaurus/theme-common';
import CodeBlock from '@theme/CodeBlock';
import Layout from '@theme/Layout';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import sizes from '../bundleSizes.json';
import { formatKiB } from '../components/BundleSizes';
import { headLabels, headNames, type HeadName } from '../heads';
import { Band } from '../home/Band';
import { formCode, sharedCode } from '../home/formCode';
import { FormStack } from '../home/FormStack';
import { headInfo } from '../home/heads';
import { HeadShow, panelHeads } from '../home/HeadShow';
import styles from '../home/home.module.css';
import { HydraScene } from '../home/HydraScene';
import { LoadQueue } from '../home/loadQueue';
import { chooseSeason, chooseSeasonScript, saveSeason, useSeason } from '../home/season';

/** The homepage, which shows the same components in every head. The heads share their state with
 *  each other and with a 3D scene. It has a Christmas variant, which `season.ts` chooses. */
export default function HomePage(): ReactNode {
    useEffect(chooseSeason, []);
    return (
        <HtmlClassNameProvider className="home-page">
            <Head><script>{chooseSeasonScript}</script></Head>
            <Layout description="Write Once, Run Anywhere">
                <main className={styles.home}>
                    <Lair/>
                    <Band/>
                    <CodeSection/>
                    <Features/>
                    <SeasonBar/>
                </main>
            </Layout>
        </HtmlClassNameProvider>
    );
}

/** The first two pages, in front of a hydra that is taller than the window: a panel that shows one
 *  head after another, then a small form in all heads at once, which controls the hydra. */
function Lair(): ReactNode {
    const section = useRef<HTMLElement>(null), first = useRef<HTMLDivElement>(null), second = useRef<HTMLDivElement>(null);
    const [contents] = useState(() => [first, second] as const);
    const [queue] = useState(() => new LoadQueue(['panel', 'hydra', ...panelHeads, 'custom']));
    return (
        <section ref={section} className={styles.lair}>
            <HydraScene section={section} contents={contents} queue={queue}/>
            <div className={styles.pages}>
                <div className={styles.page}>
                    <div ref={first} className={styles.content}>
                        <header className={styles.intro}>
                            <h1>Hydral: Grow&nbsp;more&nbsp;heads</h1>
                            <p>Hydral is a React UI toolkit with interchangeable renderers (“heads”):</p>
                            <div className={styles.actions}>
                                <Link className={styles.primary} to="/getting-started">Get started</Link>
                                <Link className={styles.secondary} to="/playground">Playground</Link>
                            </div>
                        </header>
                        <HeadShow queue={queue}/>
                    </div>
                </div>
                <div className={styles.page}>
                    <div ref={second} className={styles.content}>
                        <header className={styles.formsIntro}>
                            <h2>Six heads, one brain</h2>
                            <p>All sharing the same state and code (see below). Chopping heads off is supported.</p>
                        </header>
                        <FormStack queue={queue}/>
                    </div>
                </div>
            </div>
        </section>
    );
}

/** The form's code, and the startup code that chooses its head. */
function CodeSection(): ReactNode {
    const [head, setHead] = useState<HeadName>('html');
    const { install, startup, note } = headInfo[head];
    return (
        <section className={styles.section}>
            <h2>Write Once, Run Anywhere</h2>
            <p className={styles.lede}>
                It doesn’t need to know it’s running in a terminal. And this example is
                just {formatKiB(sizes.examples.HydraForm.widgets)} minified and gzipped*!
            </p>
            <dl className={styles.legend}>
                {[['e', 'editors'], ['c', 'containers'], ['m', 'miscellaneous']].map(([letter, meaning]) =>
                    <div key={letter}><dt><code>{letter}</code></dt><dd>{meaning}</dd></div>)}
            </dl>
            <div className={styles.columns}>
                <div>
                    <CodeBlock language="tsx" title="HydraForm.tsx">{formCode}</CodeBlock>
                    <CodeBlock language="tsx" title="shared.ts">{sharedCode}</CodeBlock>
                </div>
                <div>
                    <div className={styles.headPicker} role="group" aria-label="Head">
                        {headNames.map(name => (
                            <button key={name} type="button" aria-pressed={name === head} onClick={() => setHead(name)}>
                                {headLabels[name]}
                            </button>
                        ))}
                    </div>
                    <CodeBlock language="sh">{install}</CodeBlock>
                    <CodeBlock language="tsx" title="main.tsx" metastring="{2}">{startup}</CodeBlock>
                    {note && <p className={styles.note}>{note}</p>}
                </div>
            </div>
            <p className={styles.note}>
                * The HTML-only version with the widgets that it uses, not counting React.
                See <Link to="/minimizing-bundle-size">Minimizing bundle size</Link>.
            </p>
        </section>
    );
}

const features: { title: string; body: ReactNode; code: string }[] = [
    {
        title: 'One prop binds a field',
        body: <>A holder is an object with <code>get</code> and <code>set</code>. It replaces the pair of
            value and onChange, and carries the field’s name to validation.</>,
        code: `<e.TextBox label="Name" value={hydra.name}/>`,
    },
    {
        title: 'Numbers know their units',
        body: <>Store kelvin and show Celsius. Number boxes parse what people type in their own locale, and
            sliders take the same props.</>,
        code: `const celsius = new Unit('°C', 1, { offset: -273.15 });
<e.NumberBox label="Lair" value={lair.temp} unit={celsius}/>`,
    },
    {
        title: 'One style sheet for every head',
        body: <>Themes are written in one style language with nesting, states and variables. Browser heads
            compile it to CSS; the native and terminal heads evaluate it themselves.</>,
        code: `installTheme({
    Button: { borderRadius: 6, '&:hover': { opacity: 0.9 } },
});`,
    },
    {
        title: 'The hard widgets are included',
        body: <>Virtualized lists, searchable selects, combo boxes, date and color pickers, menus, dialogs and split
            panes, in every head. SVG drawings too, except in the terminal, which shows text in their place.</>,
        code: `<e.Select label="Lair" value={hydra.lair} list={swamps}
          searchable/>`,
    },
];

function Features(): ReactNode {
    return (
        <section className={styles.section}>
            <h2>What every head can do</h2>
            <div className={styles.features}>
                {features.map(({ title, body, code }) => (
                    <article key={title}>
                        <h3>{title}</h3>
                        <p>{body}</p>
                        <CodeBlock language="tsx">{code}</CodeBlock>
                    </article>
                ))}
            </div>
            <p className={styles.more}>
                Also: 4,233 Material icons, translations of the widgets’ phrases in 8 languages, and adapters for
                MobX or no state library at all. <Link to="/introduction">Read the manual</Link> or{' '}
                <Link href="https://github.com/loycnet/hydral">see the source on GitHub</Link>. Hydral is free under the
                MIT license.
            </p>
        </section>
    );
}

/** Switches between the page's variants. */
function SeasonBar(): ReactNode {
    const isChristmas = useSeason() === 'christmas';
    return (
        <footer className={styles.seasonBar}>
            <Band/>
            <button type="button" role="switch" aria-checked={isChristmas}
                    onClick={() => saveSeason(isChristmas ? 'regular' : 'christmas')}>
                <span aria-hidden/>Christmas
            </button>
        </footer>
    );
}
