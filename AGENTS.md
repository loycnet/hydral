# hydral

This repo is an npm workspace holding the `@loyc/hydral*` packages; each folder is named after its package:

- `@loyc/hydral`: `src/holders/holders.ts` defines `Holder<T>` (a wrapper around a value with `get()` and `set()`) and functions that create holders (`holdValue`, `holdProp`, `holdProps`, `holdTree`); it also has validation messages, units, number parsing, `src/holders/reactivity.ts` (the `ReactivityAdapter` that holders and widgets use) and translation (`t`, translators, helpers and `TranslationMap`s, with `widgetTranslations` for the widgets' own phrases; see docs/design/translation.md). Subpaths: `@loyc/hydral/react` (app-facing component contracts, the `e`/`c`/`m`/`s` registries, `initUi`, `installTheme`, contexts, holder hooks, and `MessageBox`; see docs/design/widgets.md), `@loyc/hydral/impl` (toolkit for head authors and low-level components: head-neutral `*Logic` hooks, layout/virtualization helpers, styling engine integration, and internal utility types), `@loyc/hydral/react/dateBox`, `timeBox`... (plain widgets, built from other widgets, which register themselves as registry defaults when imported; `@loyc/hydral/react/plain` registers them all, lazily), `@loyc/hydral/mobx` (a MobX reactivity adapter), `@loyc/hydral/jsx` (an optional JSX runtime that turns HTML-like tags such as `<b>` and `<div>` into widgets) and `@loyc/hydral/css` (a CSS engine for heads that do not render with a browser's CSS, and a compiler to CSS for those that do; see docs/design/css-engine.md; `@loyc/hydral/css/namedColors` teaches it the names of CSS's colors).
- `@loyc/hydral-native`: the React Native head (React Native 0.82+), styled by `StyleEngine` from `src/css/defaults.ts`. Its tests run with react-native-web in jsdom.
- `@loyc/hydral-html`: the HTML head, which renders the widgets as HTML elements (`TextBox`, `NumberBox`, `CheckBox`, `Select`, ...), styled by `src/css/defaults.ts`, which `npm run css -w @loyc/hydral-html` compiles to `src/css/defaultCss.ts` after you change it. `src/partial-heads.ts` has a head per widget, with the widgets it needs. `test-kit/sharedBehavior.tsx` runs the tests that every head must pass, through a `Driver` for its platform; `test-kit/headConformance.tsx` adds what needs a DOM, such as ARIA attributes, for heads that render HTML.
- `@loyc/hydral-html-mui`: the MUI head (`htmlMuiHead`): `htmlHead` with the widgets that Material UI 9 has replaced by ones made of MUI components, which reuse the HTML head's behavior hooks (`useMenuItems`, `useListBox`...).
- `@loyc/hydral-tui`: the terminal head (`tuiHead`, `renderTui`) for Node.js 22.12+, also over SSH; see docs/design/tui-head.md. `src/host/` is its own React renderer (react-reconciler and Yoga): a quantizer turns the style sheet's pixels into whole cells (10px wide, 20px tall) before layout, and `TuiSession` handles one terminal's input, focus, hover emulation, overlays and painting, with no module-level state about a terminal. Tests render into an in-memory terminal with `renderForTest` and compare the screen as text. `src/workbench/` is the terminal inspector that `npx @loyc/hydral-tui` runs.
- `@loyc/hydral-icons` and `@loyc/hydral-icons-more` (Google's Material icons, one module per icon) are in another repo, `loycnet/hydral-icons` (`D:\hydral-icons` on David's PC). It also generates the core's copies of the icons that its widgets draw (`@loyc/hydral/src/react/contracts/icons.ts`). Its packages do not depend on the core: their `icon.d.ts` files have copies of the type `IconData` of `@loyc/hydral/react`, which `m.Icon` draws, so if you change that type, change those too.
- `demo/` (private): one demo that every head shows, from the packages' sources. `demo/src/` has the page and all its state (`demoModel.ts`), written with widgets only (no HTML elements, and no props of one head). Around it, `demo/web/` (`npm run demo`, and the page `/demo` of the manual's site through `demo/web/mount.ts`) switches between six heads while it runs: React Native through react-native-web (`scripts/nativeOnWeb.ts`), the terminal head in the page, and the custom one, `demo/blocks/` (`blocksHead`: the HTML head with square blocks for fields, of which the manual's page "Building heads" is a tour), whose theme also gives the main form two columns; `demo/terminal/` (`npm run demo:tui`) shows it in the current terminal, and `demo/native/` is a React Native app (a workspace of its own); `npm run android` starts an emulator if needed and runs it there (`demo/native/scripts/android.mts`; `-- --release` builds a release APK). When a demo needs code for a special case, consider handling it in the packages instead.
- `manual/` (private): the reference manual, a Docusaurus site whose API pages TypeDoc generates from the core's doc comments, and whose component pages (a gallery per registry, and a page per widget with a table of its props) `manual/scripts/generatePages.mts` generates from the doc comments in `Editors`, `Containers` and `MiscComponents`; so every widget there needs a description and an `@example` with all of its commonly used props, optional ones too: in one line if its JSX fits in 94 characters, or else two of the widget in a `c.FlexCol`, the first in one line and the second with more props. A fenced block marked `tsx demo` in a doc comment (after `@example`) or in `manual/docs/` becomes a live, editable example, shown in every head: a JSX expression, statements ending in `return`, or a whole component (a long one is in `manual/examples/`, and `manual/scripts/includeExamples.ts` copies it into its page, so edit it there); `expandExample` (`manual/src/exampleCode.ts`) adds the import and the rest. `manual/docs/minimizing-bundle-size.mdx` shows the sizes of example apps, which `npm run sizes` measures (`manual/scripts/measureBundles.ts`) and writes to `manual/src/bundleSizes.json`; run it when a test says that the file is out of date, and mention a notable change of size in the commit message. `npm run manual` in the root serves it and `npm run manual:build` builds it. `npm run typecheck` checks every example, and `npm test` renders each in every head. Each head is bundled with its own copy of the core (`manual/heads/`, `manual/scripts/buildHeads.mts`), because the widget registries are global. But CSS applies to the whole page, so the custom heads' style sheets apply only to widgets with a class of their own. Its homepage (`manual/src/pages/index.tsx` and `manual/src/home/`) shows a panel (`home/lair/`) in one head after another, laid out in cells of 10 by 20 pixels so that every head puts its widgets at nearly the same places, and a small form in every head at once, of which the sixth, `heads/customHome.tsx`, is a custom head for the homepage alone (`home/columns/`: the 3D head with its fields in columns and an axe for a button); the heads share state through `SharedState` (`manual/heads/demoHost.tsx`). Behind them is a 3D hydra, `manual/src/hydra3d/` (see its readme). `.github/workflows/pages.yml` publishes the site at hydral.loyc.net on each push to master. Its icon search (`manual/src/icons/`, on the page `icons.mdx`) is a Hydral UI too; `loycnet/hydral-icons` generates its `iconInfo.json`, and `manual/scripts/writeIconData.mts` joins that with the installed icon packages. See the manual's section in docs/design/decisions.md.

The root package.json is a private workspace root that is never published. In the root, `npm run build`, `npm run typecheck`, `npm test` and `npm run check-load` (which loads the built packages) cover every package. `npm run test:compat` (`-- react18`, `preact10` or `preact11` for one) runs the tests of the core and the browser heads with another React, or with Preact in its place: so make a widget with a `ref` prop with `reactiveWithRef`, and do not count on React's synthetic events. Each package builds to ES modules in `dist` via `scripts/build-package.mjs`; there is no CommonJS build. `npm run safePublish` publishes the six packages after all of those and testpack (the "testpack" section of package.json), which runs the tests against the packed packages (`vitest.testpack.config.ts`).

`@loyc/hydral` replaces the `holders` package, whose last release was 5.0.1 (git tag `v5.0.1`).

Planned direction: `@loyc/hydral` becomes renderer-neutral (holder types, reactivity adapter, validation, units, widget prop contracts and logic hooks), and "heads" render the widgets, starting with `@loyc/hydral-html` and `@loyc/hydral-mui`.

## Folder levels

Each package's `src/` is divided into folders by level: a module may import from its own folder
and from folders whose names sort before its own, but not from later folders, nor from the modules
of a folder that holds its own, such as `index.ts` (`scripts/folderLevels.test.ts` checks this;
tests may import anything). So lower-level code goes in folders that sort first. The heads use
`basics/` (platform helpers and head-specific prop types), `css/` (styling and style sheets), `hooks/`
(behavior, including hooks that other heads reuse), `panels/` (widgets that edit no value),
`popups/` and `value-editors/`, with the head itself at the root. Core uses `all-purpose/`,
`css/`, `geometry/`, `holders/`, `language/`, `parsing/`, `platform/` (`os-services.ts`: the clipboard, modifier keys, `delay`...), `react/` (`all-purpose/`, `contracts/`,
`framework/`, `logic/`, `widgets/`) and `tsx/`. Code generators go in a package's `scripts/`
folder, which is not published; the code they generate goes in the folder of its level, with a
header that says how to regenerate it.

## Documentation

Each fact has one home. Link to it from elsewhere rather than repeating it:

| What | Where |
|---|---|
| What app developers need to know: concepts, how-tos, pitfalls, sizes | The manual: `manual/docs/*.md(x)`, and `manual/docs/guides/` for one topic each |
| What authors of widget libraries and of heads need to know besides that | `manual/docs/extending/`, with a page for each of the two |
| What a widget, prop or function does | Its doc comment, from which the manual's component and API pages are generated |
| How and why Hydral is built as it is, and decisions with the user's words | `docs/design/` (one file per subject; `decisions.md` for the rest) |
| How to build, test, run demos | `CONTRIBUTING.md` |
| What agents need besides that: a map of the repo, directives | This file |

List each new page of the manual in `manual/sidebars.ts`, under its audience. In the manual, word an
instruction as an instruction, not as a description that the reader must interpret: "List heads in
`devDependencies`", not "The head is only a development dependency".

Keep readmes short, since people read them on GitHub and npm to decide whether to look further: what the
package is, its size, how to install it, one example, and links to the manual. When a change makes
something in the manual wrong or incomplete, update it in the same commit. The readmes and the manual
say that a small form takes less than 10 KiB; `manual/src/bundleSizes.test.ts` checks it.

## Checking the native head on Android

jsdom tests can't show layout, so check visual changes on the emulator, headless (paths for this PC; `adb` and
`emulator` are in `%LOCALAPPDATA%/Android/Sdk`):

1. Start the emulator in the background: `emulator -avd Pixel_9_API_36 -no-window -no-audio -gpu swiftshader_indirect
   -no-snapshot-save`, then wait for `adb shell getprop sys.boot_completed` to print 1.
2. Build from sources, in `demo/native/android`, with `JAVA_HOME` set to
   `%LOCALAPPDATA%/mise/installs/java/21.0.2`: `./gradlew createBundleReleaseJsAndAssets --rerun assembleRelease -q`
   (`--rerun` forces a new JS bundle).
3. Install and launch: `adb install -r app/build/outputs/apk/release/app-release.apk`, then
   `adb shell monkey -p net.loyc.hydral.demo -c android.intent.category.LAUNCHER 1`.
4. Screenshot with `adb exec-out screencap -p > shot.png` (1080x2424 pixels), crop it, and read it; tap with
   `adb shell input tap X Y` in screenshot pixels; read logs with `adb logcat -d -s ReactNativeJS:V`. The demo's
   SegmentedControl "Labels" switches label placement; tap the "Read-only" text, not its switch.

## The Programming Process (TPP)

Follow the skill `the-programming-process`
([SKILL.md](.agents/skills/the-programming-process/SKILL.md)) on every task that writes code,
unless asked to "bypass" it or to "prototype". It covers planning, tests, the second pass (another
agent reviews the code; `SKILL.second-pass.md` tells it how) and commit messages
(`SKILL.commit-messages.md`). By default, commit after completing a feature or bug fix, and offer
to push it. If your tool does not list the skill, find it with a Grep for `^description:` in
`.agents/skills`.

## Directives

### Prime directives

- Goals: succinct, elegant code that stays small when compiled or minified, uses system resources efficiently at run time, communicates intent clearly, is flexible and extensible, and above all is convenient for developers to use. When you see a more well-rounded solution, suggest it. Assume until version 1.0.0 that this project has no users: anything may change to serve these goals, and no back-compat code is needed.
- Optimize the complete application code that a developer must write, including imports, initialization, state management and error handling. Make the easiest correct solution small and efficient by default. Define shared widget behavior independently of how each head presents it, and test that behavior in every head.
- Concise, elegant, reuseable and reused code are crucial to maximize agents' productivity. Concise does NOT mean minimizing newlines. Instead, follow the generalized DRY principle: factor code to avoid repeating patterns of any kind. When adding features, actively seek out similar functionality to find opportunities for code re-use. Make the code concise via in-function refactoring during the Second Pass. Do not without approval add large ancillary code blocks to handle special cases.
- Care about Separation of Concerns and Information Hiding
- To give reviewers a simpler diff, avoid unnecessary changes during tasks (but you can ignore added/removed BOMs)
- NEVER USE `as any`. DO NOT USE `: any`. AVOID `as unknown as`.

### Style directives

- Put high-level code first and callers before callees (helper functions at bottom).
  - Put nested functions at the bottom of the outer function or of the block it is called from.
- Renaming something? If the file has that name, rename it too.
- Wrap code before column 120 and comments before column 100
- Naming (see `manual/src/api-overview.md` for Hydral's public type, function, prop, and constant naming conventions):
  - Use verb phrases for names of new functions: findFoo(), not fooLookup()
  - Affixes: XIfY() = do X in case of Y, TryX() = "do X if possible" or "does not throw on failure", MaybeX() = do X if a condition to complex to describe in an IfY suffix holds; XCore() = XCore is the "core" of X() which does ancillary tasks like checking permissions
  - Use Is/Are/Get prefix on getter functions, but React Components and fast property-like queries can use a noun: `double MinimumAt(timeIndex)`
  - Indicate whether transforms are in-place or not (`reverse()` vs `getReversed()`)
  - Very long names are OK on rarely-used symbols; very oft-used words/symbols can be abbreviated
- Avoid one-liner loops/flow: spread `if (x) continue` and `for (let x of list) write(x)` over two lines
- Prefer nesting over early exit, e.g. instead of

    let c = list.find(...);
    if (!c) break;
    Change(c);
    ...

  write
  
    let c = list.find(...);
    if (c) {
        Change(c);
        ...
    }

### Other

- Use subagents more often when your task is large and context exceeds 100K tokens
- Unless you're on a dedicated temporary worktree, other agents may be working in the same tree so prefer not to stash and never switch branches when the user didn't explicitly ask for it
- When fixing/preventing an error from 3rd-party software, include a comment quoting verbatim the error that is being fixed and what triggers it. Consider quoting it in the commit message too.

## Communication

Always write clearly, plainly, and unambiguously:

1. Prefer active voice to make the subject of each sentence explicit
2. Prefer unabbreviated code symbols over English paraphrase or pronouns: the label options => `LabelProps`
3. Be specific.
4. Don't use mannered prose, e.g. avoid "gate" and similar metaphors, and prioritize clarity over concision: "keepBadText flows to useTextBase which now gates reverting on it" => "TextBox passes the new keepBadText prop to useTextBase, which leaves unparseable text in the box when it's true, instead of reverting it on blur".
5. Talk like Peter Miller, Scott Alexander, Matt Yglesias, Spencer Greenberg or Julia Galef
6. Label things with numbered codes that are unique within a conversation, so the user can refer to them unambiguously:
  - P1, P2, ..., Pn: Numbered proposals or propositions
  - F1...Fn: findings
  - D1...Dn: decisions
  - T1...Tn: tests
  - B1...Bn: bugs
  - S1...Sn: sections
  - You can invent new series too
7. Assume your human is unfamiliar with the code: you read (and wrote) it so they didn't have to. As you start a paragraph, share background info to help make sense of what comes next.
8. When your speech was vague/ambiguous, follow up immediately with a clarifying example, parenthetical or ", I mean..."
9. When writing plans, state where in the code each change will be made, and include member/function/type names with signatures.
