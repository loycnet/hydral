# Contributing to Hydral

This repository is an npm workspace containing the `@loyc/hydral*` packages.

## Setup, build, and checks

Run these commands from the repository root:

```sh
npm install
npm run build
npm run typecheck
npm test
npm run check-load
```

- `npm run build` compiles each package to ES modules with `.d.ts` declarations, in `dist`.
- `npm run typecheck` runs `tsc --noEmit` across every workspace.
- `npm test` runs the Vitest suite (including jsdom tests for the HTML, MUI, 3D, and React Native
  heads, and in-memory terminal tests for the TUI head).
- `npm run test:compat` runs the tests of the core and the browser heads with React 18 and with
  Preact 10 and 11, which it installs in `.compat`.
- `npm run check-load` verifies that every built package loads.

## The manual

```sh
npm run manual        # serves it at http://localhost:3000
npm run manual:build  # builds it into manual/build
```

`manual/` holds the reference manual, the home of all documentation for users (AGENTS.md says what goes
where). Its guides are in `manual/docs`, and its API pages come from the doc comments in the packages'
sources, and so do its live examples. To add an example, put a block marked `tsx demo` in a doc
comment:

```ts
/** A drop-down list of options to choose one of.
 *  @example
 *  ```tsx demo
 *  const shape = useHeldState('sphere');
 *  return <e.Select label="Shape" value={shape} list={['cylinder', 'sphere', 'box']}/>;
 *  ``` */
```

The manual wraps it in a component and imports `c`, `e`, `m` and `useHeldState`; write the other
imports in the example. These options can follow `demo`: `code-below` shows the code at first,
`height=300` gives the result a least height in pixels, `max-width=480` a greatest width, and `head=custom`
chooses the head to show first. A page can also quote an exported function or constant of a module, with its doc
comment: ```` ```tsx from=../demo/blocks/head.ts#blocksHead ````. `npm run typecheck` copies the code into the block.
`npm run typecheck` checks the examples, and `npm test` renders them in every head. After you change
a package's source, including its doc comments, restart `npm run manual`.

Write a long example in a file of its own, such as `manual/examples/TankTable.tsx`, so that your editor
checks it as you type. The file is a complete module that starts with
`import { c, e, m, useHeldState } from '@loyc/hydral/react';`, exports nothing and has the same name as its
component. To show it in a page of `manual/docs`, put an empty block there that starts with
```` ```tsx demo file=examples/TankTable.tsx ````. `npm run manual`, `npm run manual:build` and
`npm run typecheck` copy the file into the block, so do not edit the copy.

## Running the demos

Every head shows the same demo page, `demo/src`, directly from the packages' TypeScript sources, so no
`npm run build` is needed first.

### Browser demo (all heads)

```sh
npm run demo
```

The buttons beside the title switch between the heads, which keeps the state of the page. React Native runs through
react-native-web, the terminal head draws its cells in the page, and "Custom" is the head in `demo/blocks/`. The page
`/demo` of the manual's site shows the same demo. You can also
double-click `Run-demo.cmd` on Windows or run `./Run-demo.sh` on macOS or Linux. Open the URL that Vite prints (usually `http://localhost:5173`) in a browser.

### Terminal demo (TUI)

```sh
npm run demo:tui   # runs in the current terminal with tsx
```

Requires Node.js 22.12 or later. `npm run inspect -w @loyc/hydral-tui` runs the terminal inspector, which users get
with `npx @loyc/hydral-tui`, from sources.

### React Native demo (Android and iOS)

With Android Studio installed and an emulator created in its Device Manager, run one of these from
the repository root on Windows, macOS, or Linux (Node 22.18 or later):

```sh
npm run android                  # debug app with Metro, which reloads as you edit
npm run android -- --release     # release APK in demo/native/hydral-demo.apk
npm run android -- --avd Pixel_9 # start a specific emulator
```

Unless a device is already connected, `npm run android` starts an emulator (prompting if you have
several AVDs and omitted `--avd`). Unless you pass `--release`, it then prompts whether to build a
release APK; after 10 seconds with no answer, it picks the first AVD and a debug build. The script
(`demo/native/scripts/android.mts`) locates the Android SDK via `ANDROID_HOME` or
Android Studio's default folder, and Java via `JAVA_HOME` or Android Studio's bundled JDK. You can
also double-click `Run-demo-Android.cmd` on Windows or run `./Run-demo-Android.sh` on macOS or
Linux. Metro stays in the same terminal and automatically picks the next free port when port 8081
is already in use.

For iOS, run `npx react-native run-ios` inside `demo/native` on macOS.

#### Testing on a physical Android phone

The debug build runs React Native in development mode, which is much slower than a release APK; to
judge real performance, use `--release` on a phone:

- **Over USB:** enable USB debugging (Settings > About phone > tap Build number 7 times, then
  Settings > System > Developer options > USB debugging), connect the phone, close any running
  emulator (or set `ANDROID_SERIAL` to the phone's serial from `adb devices`), and run
  `npm run android -- --release` to build, install, and launch the APK.
- **Manual install:** copy `demo/native/hydral-demo.apk` to the phone and open it there,
  allowing the app you open it with to install unknown apps.

## Material icons

`@loyc/hydral-icons` and `@loyc/hydral-icons-more` are in another repository,
[loycnet/hydral-icons](https://github.com/loycnet/hydral-icons), which also generates the core's own icons
(`@loyc/hydral/src/react/contracts/icons.ts`); its AGENTS.md says how.
