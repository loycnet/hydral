// Takes screenshots of the harness, each in a browser of its own, a few at a time:
// node shoot.mjs <folder> <name>:<width>x<height>:<query> ...    (PORT is the harness's port)
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const chromePath = 'C:/Program Files/Google/Chrome/Application/chrome.exe', port = process.env.PORT ?? 5391;
const [folder, ...shots] = process.argv.slice(2), sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
mkdirSync(folder, { recursive: true });
const queue = shots.map((shot, i) => ({ shot, i }));
async function shoot(shot, debugPort) {
    const [name, size, query] = shot.split(':'), [width, height] = size.split('x').map(Number);
    const profile = mkdtempSync(join(tmpdir(), 'hydra3d-'));
    const chrome = spawn(chromePath, ['--headless=new', `--remote-debugging-port=${debugPort}`,
        `--user-data-dir=${profile}`,
        '--use-angle=d3d11', '--enable-gpu', '--hide-scrollbars', '--no-first-run',
        ...(process.env.CHROME_FLAGS ?? '').split(' ').filter(Boolean), 'about:blank'], { stdio: 'ignore' });
    const exited = new Promise(resolve => chrome.on('exit', resolve));
    try {
        const send = await connect(debugPort);
        await send('Runtime.enable');
        await send('Page.enable');
        await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
        await send('Page.navigate', { url: `http://localhost:${port}/?${query}` });
        const isReady = await waitFor(async () => (await evaluate(send,
            'document.documentElement.dataset.ready')) === 'yes' || send.hasFailed(), 15000);
        if (!isReady)
            console.log(name, 'was not ready in time');
        await sleep(Number(new URLSearchParams(query).get('wait') ?? 300));
        if (process.env.EVAL)
            console.log(name, JSON.stringify(await evaluate(send, process.env.EVAL)));
        const { result } = await send('Page.captureScreenshot', { format: 'png' });
        writeFileSync(join(folder, `${name}.png`), Buffer.from(result.data, 'base64'));
        void send('Browser.close');
    } finally {
        await Promise.race([exited, sleep(3000)]);
        chrome.kill();
        await sleep(200);
        rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
    }
}

async function connect(debugPort) {
    let pages;
    await waitFor(async () => pages = await fetch(`http://127.0.0.1:${debugPort}/json`).then(r => r.json(),
        () => undefined), 15000);
    const socket = new WebSocket(pages.find(page => page.type === 'page').webSocketDebuggerUrl), pending = new Map();
    await new Promise(resolve => socket.onopen = resolve);
    socket.onmessage = ({ data }) => {
        const { id, method, params, ...rest } = JSON.parse(data);
        if (id)
            pending.get(id)(rest);
        else if (method === 'Runtime.exceptionThrown')
            fail( params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
        else if (method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(params.type))
            report(params.args.map(a => a.value ?? a.description).join(' '));
    };
    let last = 0, hasFailed = false;
    const send = (method, params = {}) => new Promise(resolve => {
        pending.set(++last, resolve);
        socket.send(JSON.stringify({ id: last, method, params }));
    });
    return Object.assign(send, { hasFailed: () => hasFailed });

    function fail(message) {
        report(`EXCEPTION ${message}`);
        hasFailed = true;
    }
}

const reported = new Set();

/** Prints an error once; of a shader's error, only the lines that matter. */
function report(text) {
    const lines = text.split('\n'), brief = lines.filter(line => /^ERROR|^> /.test(line)).slice(0, 4).join('\n')
        || text.slice(0, 500);
    if (!reported.has(brief))
        console.log(brief);
    reported.add(brief);
}

const evaluate = async (send, expression) =>
    (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;

async function waitFor(test, timeout) {
    for (const end = Date.now() + timeout; Date.now() < end; await sleep(100))
        if (await test())
            return true;
    return false;
}

// Last, because it uses the constants above
await Promise.all(Array.from({ length: Number(process.env.JOBS ?? 4) }, async () => {
    for (let next = queue.shift(); next; next = queue.shift())
        await shoot(next.shot, 9600 + Math.floor(Math.random() * 300) * 10 + next.i % 10);
}));
