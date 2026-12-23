// Runs the demo on Android, on Windows, macOS or Linux: starts an emulator unless a device is connected, then
// either builds a debug app that loads its JavaScript from Metro (which reloads it as you edit the sources) or
// builds a release APK that holds its JavaScript, copies it to demo/hydral-demo.apk (for sideloading)
// and installs it.
//
//     node scripts/android.mts [--avd <name>] [--release]
//
// Node runs this TypeScript file directly since Node 22.18. It finds the Android SDK through ANDROID_HOME (or
// ANDROID_SDK_ROOT, or the default folder of Android Studio) and Java through JAVA_HOME (or the Java that comes
// with Android Studio). Without --avd, it starts the only AVD, or asks which one if there are several. Unless
// given --release, it then asks whether to build a release APK. Each question has a 10-second timeout, after
// which it picks the first AVD and a debug build; it skips the second question if the first went unanswered,
// and both if stdin is not a terminal. With several devices connected, set ANDROID_SERIAL to the one to use.
import { spawn, spawnSync, type ChildProcess, type SpawnSyncOptions } from 'node:child_process';
import { copyFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const demoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isWindows = process.platform === 'win32';
let metro: ChildProcess | undefined;
const reactNativeCli = path.join(
    path.dirname(createRequire(import.meta.url).resolve('react-native/package.json')), 'cli.js');
const sdk = findAndroidSdk();
const adb = path.join(sdk, 'platform-tools', isWindows ? 'adb.exe' : 'adb');
const emulator = path.join(sdk, 'emulator', isWindows ? 'emulator.exe' : 'emulator');
setJavaHomeIfMissing();

const args = process.argv.slice(2);
let release = args.includes('--release');
let isUserAway = !process.stdin.isTTY;
let emulatorExitCode: number | null | undefined;
if (listDevices().length === 0) {
    const avd = getArgValue('--avd') ?? await chooseAvd();
    console.log(`Starting the emulator ${avd}`);
    const emulatorProcess = startEmulator(avd);
    emulatorProcess.on('exit', code => emulatorExitCode = code);
    emulatorProcess.unref();
}
if (!release && !isUserAway) {
    const answer = await askWithTimeout('Build a release APK instead of a debug app with Metro (y/n)? [n] ');
    release = /^y/i.test(answer ?? '');
}
if (release) {
    // The build needs no device, so it runs while the emulator boots
    const apk = path.join(demoDir, 'hydral-demo.apk');
    console.log(`Building the APK into ${apk}`);
    const androidDir = path.join(demoDir, 'android');
    const gradleArgs = ['createBundleReleaseJsAndAssets', '--rerun', 'assembleRelease', '-q'];
    // Node runs .bat files only through cmd, which may not search the current folder for them
    if (isWindows)
        run(process.env.ComSpec ?? 'cmd.exe', ['/d', '/c', '.\\gradlew.bat', ...gradleArgs],
            { cwd: androidDir });
    else
        run(path.join(androidDir, 'gradlew'), gradleArgs, { cwd: androidDir });
    copyFileSync(path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk'), apk);
    console.log(`Built ${apk}. To install it on a phone, either
- turn on USB debugging (tap Settings > About phone > Build number 7 times, then turn on Settings >
  System > Developer options > USB debugging), connect the phone by USB, close the emulator (or set
  ANDROID_SERIAL to the phone's serial from \`adb devices\`) and run \`npm run android -- --release\`; or
- copy the APK to the phone and open it there, letting the app you open it with install unknown apps.`);
    await waitForBoot();
    run(adb, ['install', '-r', apk]);
    run(adb, ['shell', 'am', 'start', '-n', 'net.loyc.hydral.demo/.MainActivity']);
} else {
    const port = await getOrStartMetroPort();
    await waitForBoot();
    // Builds and installs the app, points the device's Metro port at Metro, and launches the app
    run(process.execPath, [reactNativeCli, 'run-android', '--no-packager', '--port', String(port)]);
    if (metro)
        console.log('Metro keeps running here, so the app reloads as you edit; press Ctrl+C to stop it.');
}

function findAndroidSdk(): string {
    const home = os.homedir();
    const candidates = [
        process.env.ANDROID_HOME,
        process.env.ANDROID_SDK_ROOT,
        isWindows ? path.join(process.env.LOCALAPPDATA ?? '', 'Android', 'Sdk') : undefined,
        path.join(home, 'Library', 'Android', 'sdk'), // macOS
        path.join(home, 'Android', 'Sdk'), // Linux
    ];
    const found = candidates.find(dir => dir && existsSync(path.join(dir, 'platform-tools')));
    if (!found)
        fail('Android SDK not found: install Android Studio, or set ANDROID_HOME to the SDK folder.');
    process.env.ANDROID_HOME = found;
    return found;
}

/** Gradle needs a JDK; Android Studio comes with one, which this uses when JAVA_HOME is not set. */
function setJavaHomeIfMissing() {
    if (!process.env.JAVA_HOME) {
        const jbr = [
            'C:\\Program Files\\Android\\Android Studio\\jbr',
            '/Applications/Android Studio.app/Contents/jbr/Contents/Home',
            '/opt/android-studio/jbr',
            path.join(os.homedir(), 'android-studio', 'jbr'),
        ].find(dir => existsSync(dir));
        if (jbr)
            process.env.JAVA_HOME = jbr;
    }
}

/** Lists the serial numbers of the connected devices and emulators, including ones still booting. */
function listDevices(): string[] {
    return capture(adb, ['devices']).split('\n').slice(1)
        .map(line => line.trim().split('\t'))
        .filter(([, state]) => state === 'device' || state === 'offline')
        .map(([serial]) => serial);
}

function getArgValue(name: string): string | undefined {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
}

async function chooseAvd(): Promise<string> {
    const avds = capture(emulator, ['-list-avds'])
        .split('\n').map(line => line.trim()).filter(line => line && !line.startsWith('INFO'));
    if (avds.length === 0)
        fail('No Android device is connected and there is no AVD: create one in Android Studio\'s Device Manager.');
    if (avds.length === 1 || isUserAway)
        return avds[0];
    avds.forEach((avd, i) => console.log(`${i + 1}. ${avd}`));
    const answer = await askWithTimeout(`Which AVD (1-${avds.length})? [1] `);
    isUserAway = answer === undefined;
    return avds[Number(answer) - 1] ?? avds[0];
}

/**
 * Starts the emulator so that it outlives this script. On Windows, a detached process has no console, so
 * the emulator's network helper (netsimd) would open an untitled console that shows only its log. Instead,
 * `start` gives the emulator a console titled with its name, which says that closing it closes the emulator;
 * `/wait` passes the emulator's exit code on to the returned process.
 */
function startEmulator(avd: string): ChildProcess {
    if (isWindows) {
        const banner = `echo This window runs the Android emulator ${avd}; closing it closes the emulator.& echo.`;
        const commandLine = `/d /s /c "start "Android emulator ${avd}" /wait "%ComSpec%" /d /c `
            + `"${banner}& "${emulator}" -avd ${avd}""`;
        return spawn(process.env.ComSpec ?? 'cmd.exe', [commandLine],
            { detached: true, stdio: 'ignore', windowsVerbatimArguments: true });
    }
    return spawn(emulator, ['-avd', avd], { detached: true, stdio: 'ignore' });
}

/** Returns the line the user typed, or undefined if they type nothing for 10 seconds. */
async function askWithTimeout(question: string): Promise<string | undefined> {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
        return (await rl.question(question, { signal: AbortSignal.timeout(10_000) })).trim();
    } catch {
        console.log();
        return undefined;
    } finally {
        rl.close();
    }
}

async function waitForBoot() {
    console.log('Waiting for the device to boot');
    while (capture(adb, ['shell', 'getprop', 'sys.boot_completed']).trim() !== '1') {
        if (emulatorExitCode !== undefined)
            fail(`The emulator stopped (exit code ${emulatorExitCode}); is the AVD name right?`);
        await new Promise(resolve => setTimeout(resolve, 2000));
    }
}

/**
 * Returns the port of a Metro server for this demo, starting one on the first free port from 8081 unless one
 * is running already. It skips ports that other programs use, such as the Metro server of another checkout.
 */
async function getOrStartMetroPort(): Promise<number> {
    for (let port = 8081; ; port++) {
        const owner = await getPortOwner(port);
        if (owner === demoDir)
            return port;
        if (owner === undefined) {
            metro = spawn(process.execPath, [reactNativeCli, 'start', '--port', String(port)],
                { cwd: demoDir, stdio: 'inherit' });
            return port;
        }
    }
}

/**
 * Returns the project root of the Metro server on the port, '' if another program uses the port, or undefined
 * if nothing does.
 */
async function getPortOwner(port: number): Promise<string | undefined> {
    if (await isPortAvailable(port))
        return undefined;
    try {
        const response = await fetch(`http://localhost:${port}/status`, { signal: AbortSignal.timeout(1000) });
        const root = response.headers.get('X-React-Native-Project-Root');
        return root && path.resolve(decodeURIComponent(root)) === demoDir ? demoDir : '';
    } catch {
        return '';
    }
}

/** Checks whether Metro can bind the port, including when another service does not speak HTTP. */
async function isPortAvailable(port: number): Promise<boolean> {
    return new Promise(resolve => {
        const server = createServer();
        server.once('error', () => resolve(false));
        server.listen(port, () => server.close(() => resolve(true)));
    });
}

function run(command: string, commandArgs: string[], options: SpawnSyncOptions = {}) {
    const result = spawnSync(command, commandArgs, { cwd: demoDir, stdio: 'inherit', ...options });
    if (result.status !== 0)
        fail(`${command} ${commandArgs.join(' ')} failed`);
}

function capture(command: string, commandArgs: string[]): string {
    return spawnSync(command, commandArgs, { encoding: 'utf8' }).stdout ?? '';
}

function fail(message: string): never {
    console.error(message);
    metro?.kill();
    process.exit(1);
}
