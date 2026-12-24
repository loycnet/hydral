#!/usr/bin/env node
// `npx @loyc/hydral-tui`: opens the terminal inspector (see Inspector.tsx), or with --report, prints
// what the terminal supports.
import { parseArgs } from 'node:util';

import type { ColorDepth } from '../ansi/colors.js';
import { startInspector } from './Inspector.js';
import { formatReport, getTerminalFacts } from './report.js';

const usage = `Usage: npx @loyc/hydral-tui [options]

Opens the terminal inspector, which shows which keys and mouse events reach an app made with
@loyc/hydral-tui, what this terminal supports, and Hydral's widgets.

  --report          print what this terminal supports, to paste in a bug report, and exit
  --colors <depth>  show how apps look with this many colors: truecolor, 256 or 16
  --help            show this help`;

const depths: Record<string, ColorDepth> = { truecolor: 'truecolor', 256: 256, 16: 16 };

try {
    await main();
} catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1); // even if the terminal's input is still open
}

async function main(): Promise<void> {
    const { values: options } = parseArgs({ options: {
        report: { type: 'boolean' }, colors: { type: 'string' }, help: { type: 'boolean', short: 'h' },
    } });
    if (options.help) {
        console.log(usage);
        return;
    }
    if (options.colors !== undefined && !Object.hasOwn(depths, options.colors))
        throw new Error(`--colors must be one of: ${Object.keys(depths).join(', ')}`);
    if (!process.stdin.isTTY || !process.stdout.isTTY)
        throw new Error('The terminal inspector must run in a terminal, with neither its input nor its output redirected');
    const session = await startInspector({ colors: depths[options.colors ?? ''] });
    if (options.report) {
        session.exit();
        console.log(formatReport(getTerminalFacts(session)));
    }
    await session.exited;
}
