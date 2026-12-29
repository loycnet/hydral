import { readFileSync } from 'node:fs';

import { formatColorCode, isLightColor } from '@loyc/hydral';

import type { InspectedSession } from './InspectedSession.js';

/** What a terminal supports, and what tells it from other terminals: [name, value, note?]. */
export type TerminalFact = readonly [name: string, value: string, note?: string];

/** Environment variables that identify a terminal. The report has no others, since it is made to be
 *  published: SSH_CONNECTION, for one, has IP addresses. */
const terminalVariables = ['TERM', 'COLORTERM', 'TERM_PROGRAM', 'TERM_PROGRAM_VERSION', 'VTE_VERSION'];

export function getTerminalFacts(session: InspectedSession, env: NodeJS.ProcessEnv = process.env): TerminalFact[] {
    const { answers } = session, color = formatColorCode(session.background);
    const tone = isLightColor(session.background) ? 'light' : 'dark';
    const attributes = answers['secondary-device-attributes']?.parameters.join(';');
    const connections = [env.SSH_CONNECTION && 'SSH', env.TMUX && 'tmux', env.STY && 'GNU screen',
                         env.WSL_DISTRO_NAME && 'WSL', env.WT_SESSION && 'Windows Terminal'].filter(Boolean);
    return [
        ['hydral-tui', readVersion()],
        ['Node.js', `${process.version} (${process.platform} ${process.arch})`],
        ['Terminal', terminalVariables.filter(name => env[name]).map(name => `${name}=${env[name]}`).join(' ') || 'unknown'],
        ['Running in', connections.join(', ') || 'nothing known'],
        ['Device attributes', attributes ?? 'no answer', 'Tell terminals apart'],
        ['Size', `${session.columns} columns, ${session.rows} rows`],
        ['Colors', session.depth === 'truecolor' ? '24-bit' : String(session.depth)],
        ['Background', answers.background ? `${color} (${tone})` : `no answer, assumed ${color} (${tone})`],
        ['Kitty keyboard', answers['kitty-flags'] ? 'yes' : 'no',
         'With it, apps see key releases, and tell Ctrl+I from Tab'],
        ['Images', answers['image-support']?.isSupported ? 'yes' : 'no', 'The kitty graphics protocol, for m.Svg'],
        ['Mouse hover', ...(session.hasHover.get() ? ['yes'] as const : ['not seen', 'Move the mouse to check'] as const)],
        ['Emoji icons', session.emoji ? 'yes' : 'no'],
    ];
}

/** Formats facts as text to paste in a bug report. */
export function formatReport(facts: readonly TerminalFact[]): string {
    const width = Math.max(...facts.map(([name]) => name.length));
    return facts.map(([name, value]) => `${name.padEnd(width)}  ${value}`).join('\n');
}

function readVersion(): string {
    // From src/workbench or dist/workbench
    const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as
        { version: string };
    return version;
}
