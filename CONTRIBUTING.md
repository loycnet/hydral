# Contributing to Hydra

This repository is an npm workspace containing the `@loyc/hydra*` packages.

## Setup, build, and checks

Run these commands from the repository root:

```sh
npm install
npm run build
npm run typecheck
npm test
npm run check-load
```

- `npm run build` compiles each package to both ES modules (`dist/esm`) and CommonJS (`dist/cjs`)
  with `.d.ts` declarations.
- `npm run typecheck` runs `tsc --noEmit` across every workspace.
- `npm test` runs the Vitest suite (including jsdom tests for the HTML, MUI, 3D, and React Native
  heads, and in-memory terminal tests for the TUI head).
- `npm run test:compat` runs the tests of the core and the browser heads with React 18 and with
  Preact 10 and 11, which it installs in `.compat`.
- `npm run check-load` verifies that every built package loads cleanly under both `import` and
  `require`.

## The manual

```sh
npm run manual        # serves it at http://localhost:3000
npm run manual:build  # builds it into manual/build
```

`manual/` holds the reference manual. Its API pages come from the doc comments in the packages'
sources, and so do its live examples. To add an example, put a block marked `tsx demo` in a doc
comment:

```ts
/** A drop-down list of options to choose one of.
 *  @example
 *  ```tsx demo
 *  const shape = useHeldState('sphere');
 *  return <e.Select label="Shape" value={shape} options={['cylinder', 'sphere', 'box']}/>;
 *  ``` */
```

The manual wraps it in a component and imports `c`, `e`, `m` and `useHeldState`; write the other
imports in the example. Two options can follow `demo`: `code-below` shows the code at first, and
`height=300` gives the result a least height in pixels. `npm run typecheck` checks the examples, and
`npm test` renders them in every head. After you change a package's source, including its doc
comments, restart `npm run manual`.

## Running the demos

Every demo runs directly from the packages' TypeScript sources, so no `npm run build` is needed
first.

### Browser demos (HTML, MUI, and 3D)

```sh
npm run demo       # @loyc/hydra-html (plain HTML head)
npm run demo:mui   # @loyc/hydra-html-mui (Material UI head)
npm run demo:3d    # @loyc/hydra-html-3d (experimental 3D backdrop head)
```

For the plain HTML demo, you can also double-click `Run-demo.cmd` on Windows or run `./Run-demo.sh`
on macOS or Linux. Open the URL that Vite prints (usually `http://localhost:5173`) in a browser.

### Terminal demo (TUI)

```sh
npm run demo:tui   # @loyc/hydra-tui (runs in the current terminal with tsx)
```

Requires Node.js 22.12 or later.

### React Native demo (Android and iOS)

With Android Studio installed and an emulator created in its Device Manager, run one of these from
the repository root on Windows, macOS, or Linux (Node 22.18 or later):

```sh
npm run android                  # debug app with Metro, which reloads as you edit
npm run android -- --release     # release APK in @loyc/hydra-native/demo/hydra-demo.apk
npm run android -- --avd Pixel_9 # start a specific emulator
```

Unless a device is already connected, `npm run android` starts an emulator (prompting if you have
several AVDs and omitted `--avd`). Unless you pass `--release`, it then prompts whether to build a
release APK; after 10 seconds with no answer, it picks the first AVD and a debug build. The script
(`@loyc/hydra-native/demo/scripts/android.mts`) locates the Android SDK via `ANDROID_HOME` or
Android Studio's default folder, and Java via `JAVA_HOME` or Android Studio's bundled JDK. You can
also double-click `Run-demo-Android.cmd` on Windows or run `./Run-demo-Android.sh` on macOS or
Linux. Metro stays in the same terminal and automatically picks the next free port when port 8081
is already in use.

For iOS, run `npx react-native run-ios` inside `@loyc/hydra-native/demo` on macOS.

#### Testing on a physical Android phone

The debug build runs React Native in development mode, which is much slower than a release APK; to
judge real performance, use `--release` on a phone:

- **Over USB:** enable USB debugging (Settings > About phone > tap Build number 7 times, then
  Settings > System > Developer options > USB debugging), connect the phone, close any running
  emulator (or set `ANDROID_SERIAL` to the phone's serial from `adb devices`), and run
  `npm run android -- --release` to build, install, and launch the APK.
- **Manual install:** copy `@loyc/hydra-native/demo/hydra-demo.apk` to the phone and open it there,
  allowing the app you open it with to install unknown apps.

## Regenerating Material icons

`@loyc/hydra-icons`, `@loyc/hydra-icons-more`, and core's built-in icon paths
(`@loyc/hydra/src/react/icons.ts`) are generated from the Material SVG packages in
`@loyc/hydra-icons/package.json`, combined with `@loyc/hydra-icons/terminal.json` (required for
every icon) and `@loyc/hydra-icons/popularity.json`.

To regenerate both icon packages and core's icon module from the repository root:

```sh
npm run generate -w @loyc/hydra-icons
```

See `@loyc/hydra-icons/scripts/generate.mjs` for how to refresh `popularity.json` from Google's
metadata.
