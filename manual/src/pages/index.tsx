import '@fontsource-variable/commissioner/flar.css';
import Head from '@docusaurus/Head';
import Link from '@docusaurus/Link';
import { HtmlClassNameProvider } from '@docusaurus/theme-common';
import CodeBlock from '@theme/CodeBlock';
import Layout from '@theme/Layout';
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';

import { HeadDemo } from '../components/HeadDemo';
import { headLabels, headNames, type HeadName } from '../heads';
import { Band } from '../home/Band';
import { formCode, sharedCode } from '../home/formCode';
import { headInfo } from '../home/heads';
import styles from '../home/home.module.css';
import { HydraDrawing, PerchedHead } from '../home/HydraDrawing';
import { hydraState } from '../home/hydraState';
import { chooseSeason, chooseSeasonScript, saveSeason, useSeason } from '../home/season';
import { Snow } from '../home/Snow';

/** The homepage, which shows one component in every head at once. The heads share its state with
 *  each other and with a drawing. It has a Christmas variant, which `season.ts` chooses. */
export default function HomePage(): ReactNode {
    useEffect(chooseSeason, []);
    return (
        <HtmlClassNameProvider className="home-page">
            <Head><script>{chooseSeasonScript}</script></Head>
            <Layout description="A React UI toolkit in which you write a component once and render it as HTML,
                                 Material UI, React Native, a text terminal or a 3D stage">
                <main className={styles.home}>
                    <Intro/>
                    <Stage/>
                    <CodeSection/>
                    <Features/>
                    <SeasonBar/>
                </main>
            </Layout>
        </HtmlClassNameProvider>
    );
}

function Intro(): ReactNode {
    return (
        <header className={styles.intro}>
            <h1>Write it once.<br/>Grow more heads.</h1>
            <div>
                <p>
                    Hydra is a React UI toolkit with interchangeable renderers, called heads. The same component
                    becomes plain HTML, Material UI, React Native, a text terminal or a 3D stage.
                </p>
                <div className={styles.actions}>
                    <Link className={styles.primary} to="/getting-started">Get started</Link>
                    <Link className={styles.secondary} to="/playground">Open the playground</Link>
                </div>
            </div>
        </header>
    );
}

/** The drawing, and around it the same form in each head. */
function Stage(): ReactNode {
    const state = useSyncExternalStore(hydraState.subscribe, hydraState.get, hydraState.get);
    const isChristmas = useSeason() === 'christmas';
    const windows = useRef<HTMLDivElement>(null);
    useEffect(() => hydraState.subscribe(() => flashOtherWindows(windows.current!)), []);
    return (
        <section className={styles.stage} aria-label="One component in five heads">
            <Band/>
            <div className={styles.picture}>
                <Garland/>
                {isChristmas && <Snow/>}
                <div ref={windows} className={styles.windows}>
                    <div className={styles.hydra}>
                        <HydraDrawing {...state}/>
                        <p className={styles.inscription}>{state.name || '\u00a0'}</p>
                        <p className={styles.hint}>
                            Five heads are running the same component. Change something in one, and watch the others.
                        </p>
                    </div>
                    {headNames.map(head => <HeadWindow key={head} head={head}/>)}
                </div>
            </div>
            <Band/>
        </section>
    );
}

function HeadWindow({ head }: { head: HeadName }): ReactNode {
    const [error, setError] = useState<string>();
    const { target, package: packageName } = headInfo[head];
    return (
        <article className={styles.window} data-head={head} data-window>
            <div className={styles.perch}><PerchedHead isMirrored={head === 'html' || head === 'terminal'}/></div>
            <h2 className={styles.windowTitle}>{target} <code>{packageName}</code></h2>
            <div className={styles.screen}>
                <HeadDemo head={head} code={formCode} name="HydraForm" shared={hydraState} height={176}
                          isDark={head === 'terminal' || undefined} onError={setError}/>
                {error && <p role="alert">{error}</p>}
            </div>
        </article>
    );
}

/** Lights up the windows that follow a change made in another one. */
function flashOtherWindows(container: HTMLElement) {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        for (const window of container.querySelectorAll<HTMLElement>('[data-window]')) {
            if (!window.matches(':focus-within, :hover'))
                window.animate([{ boxShadow: '0 0 0 5px var(--flame)' }, { boxShadow: '0 0 0 5px transparent' }], 700);
        }
    }
}

/** The Christmas variant's lights along the top of the stage. */
function Garland(): ReactNode {
    const bulbs = [[14, 13, '#ff5d5d'], [48, 27, '#ffd34d'], [84, 34, '#62b6ff'], [120, 34, '#5fd38a'],
                   [156, 27, '#ff9de2'], [190, 13, '#ffd34d']] as const;
    return (
        <svg className={styles.garland} aria-hidden>
            <pattern id="garland" width="204" height="60" patternUnits="userSpaceOnUse">
                <path d="M0 0Q102 60 204 0" fill="none" stroke="#0b1f18" strokeWidth="2.5"/>
                {bulbs.map(([x, y, color]) =>
                    <path key={x} d={`M${x - 3} ${y - 2}h6v4c6 6 2 14-3 16c-5-2-9-10-3-16z`} fill={color} stroke="#0b1f18"/>)}
            </pattern>
            <rect width="100%" height="60" fill="url(#garland)"/>
        </svg>
    );
}

/** The form's code, and the startup code that chooses its head. */
function CodeSection(): ReactNode {
    const [head, setHead] = useState<HeadName>('html');
    const { install, startup, note } = headInfo[head];
    return (
        <section className={styles.section}>
            <h2>The component never mentions its head</h2>
            <p className={styles.lede}>
                It uses widgets from registries: <code>e</code> for editors, <code>c</code> for containers
                and <code>m</code> for the rest. Your app fills them once, at startup.
            </p>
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
        code: `m.installTheme({
    Button: { borderRadius: 6, '&:hover': { opacity: 0.9 } },
});`,
    },
    {
        title: 'The hard widgets are included',
        body: <>Virtualized lists, searchable selects, combo boxes, date and color pickers, menus, dialogs, split
            panes, and SVG drawings that work in all five heads.</>,
        code: `<e.Select label="Lair" value={hydra.lair} options={swamps}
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
                <Link href="https://github.com/loycnet/hydra">see the source on GitHub</Link>. Hydra is free under the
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
