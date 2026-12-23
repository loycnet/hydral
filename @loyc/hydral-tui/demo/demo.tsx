// The terminal head's demo: `npm run demo:tui` in the repository's root (add `-- --inline` to draw
// below the prompt instead of on the whole screen). It runs from sources, so it needs no build.

// *** When using the npm packages, import '@loyc/hydral-tui' instead of '../src/index.js' ***
import { mobxReactivityAdapter } from '@loyc/hydral/mobx';
import { c, initUi, m, MessageBoxProvider } from '@loyc/hydral/react';
import { DemoPage } from '../../hydral-html/demo/DemoPage.js';
import { renderTui, tuiHead } from '../src/index.js';

// The model is a MobX observable, so widgets and the model display update when it changes
initUi({ heads: tuiHead, reactivity: mobxReactivityAdapter });

// What is logged while the app draws on the screen would scramble it, so it waits until the app exits
const logged: unknown[][] = [];
const consoleMethods = (['log', 'info', 'warn', 'error', 'debug'] as const).map(name => [name, console[name]] as const);
for (const [name] of consoleMethods)
    console[name] = (...args: unknown[]) => logged.push(args);

const inline = process.argv.includes('--inline');
const app = await renderTui(<MessageBoxProvider><TerminalDemo/></MessageBoxProvider>,
                            { input: process.stdin, output: process.stdout, inline });
await app.exited;
for (const [name, method] of consoleMethods)
    console[name] = method;
for (const args of logged)
    console.error(...args);

/** An introduction to the terminal's keys, then the page that every head's demo shows, in a
 *  Scroller as tall as the screen (inline too, where the app stops growing at the screen's height). */
function TerminalDemo() {
    return (
        <c.Scroller sizing="fit" direction="vertical">
            <c.Div style={{ padding: '0 10px' }}>
                <m.Heading level={1}>Holders in a terminal</m.Heading>
                <m.Span>
                    Tab and Shift+Tab move the focus. <m.Span class="b">F1</m.Span> (or Ctrl+H, or Alt+H) shows
                    the focused field's help, <m.Span class="b">Shift+F10</m.Span> asks for its context menu,
                    {' '}<m.Span class="b">F8</m.Span> lets the arrow keys drive a pointer that clicks with Enter
                    and right-clicks with Shift+F10
                    (F1 there lists its keys), and <m.Span class="b">Ctrl+C</m.Span> quits. Dragging across text
                    selects it (with Alt, a rectangle; a double click selects a word) and Ctrl+C copies it;
                    {' '}<m.Span class="b">Shift</m.Span>+drag (Option+drag on a Mac) uses the terminal's own
                    selection, and <m.Span class="b">F12</m.Span> turns the mouse off for it. Where the terminal
                    reports the mouse's moves, hovering works as in a browser; elsewhere, a long press or a click
                    on something that does not take clicks hovers it.
                </m.Span>
                <m.Heading level={2}>The demo page of every head</m.Heading>
                <DemoPage initialPlacement="left"/>
            </c.Div>
        </c.Scroller>
    );
}
