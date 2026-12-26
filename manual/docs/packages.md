---
title: Packages
---

# Packages


| Package / subpath | Role |
|---|---|
| `@loyc/hydral` | Works without React: `Holder<T>`, `hold*` helpers, `Unit`, number parsing/formatting, `Message` / `ValidationIssues`, reactive state (`makeReactiveState`, `box`, `runInAction`, `setReactivityAdapter`), and translation (`t`, `makeTranslator`, `widgetTranslations`). |
| `@loyc/hydral/react` | App-facing React API: component contracts, `e`/`c`/`m`/`s` registries, `initUi()`, `installTheme()`, contexts, `useHeldState`, `reactive()`, `simpleReactivityAdapter`, and `MessageBox`. |
| `@loyc/hydral/impl` | Implementation toolkit for head authors and low-level custom widgets: head-neutral `*Logic` hooks, layout/virtualization helpers, styling engine integration, and internal utility types. |
| `@loyc/hydral/react/plain` | Registers all plain composite widgets (`DateBox`, `TimeBox`, `DateTimeBox`, color pickers) lazily; individual modules (`@loyc/hydral/react/dateBox`, etc.) are also importable directly. |
| `@loyc/hydral/css` | Works without React: cross-head style language types, `compileStyleSheets()` / `compileNodeStyle()` for browser heads, and `StyleEngine` for non-browser heads. |
| `@loyc/hydral/mobx` | `mobxReactivityAdapter` for MobX + `mobx-react-lite`. |
| `@loyc/hydral/jsx` | Optional JSX runtime (`"jsxImportSource": "@loyc/hydral/jsx"`) turning HTML-like tags (`<b>`, `<div>`, `<table>`, etc.) into Hydral widgets. |
| `@loyc/hydral-html` | HTML head (`htmlHead` and `htmlStructureHead`), compiled to CSS `@layer` rules. Requires React `>=18`. |
| `@loyc/hydral-html-mui` | Material UI 9 head (`htmlMuiHead`), built on `htmlStructureHead` and themed by MUI `ThemeProvider`. Requires `@mui/material >=9.6` and Emotion. |
| `@loyc/hydral-html-3d` | *Experimental* 3D-backdrop head (`html3dHead`, `<Stage3d>`): Three.js lit bump-mapped backdrops, bezel lights, parallax, and leaning split panes over `@loyc/hydral-html`. |
| `@loyc/hydral-native` | React Native head (`nativeHead`), styled by `StyleEngine`. Requires React `>=19`, React Native `>=0.82` (New Architecture), and `react-native-svg`. |
| `@loyc/hydral-tui` | Terminal head (`tuiHead`, `renderTui`) for Node.js `>=22.12` (including over SSH), with mouse, hover, and joined box-drawing borders. Requires React `>=19.3`. |
| `@loyc/hydral-icons` | The 1,000 most popular Material Icons / Material Symbols as per-icon path modules (`IconData`) for `m.Icon`. |
| `@loyc/hydral-icons-more` | The remaining 3,233 Material Icons / Material Symbols in the same per-icon format. |

Browse and search the icons on the page [Icons](icons.mdx). Their packages are in a repository of their own, [loycnet/hydral-icons](https://github.com/loycnet/hydral-icons).

## Migrating from `holders` 5.0.1

`holders` 5.0.1 (preserved at git tag
[`v5.0.1`](https://github.com/qwertie/holders/tree/v5.0.1)) was split into the `@loyc/hydral*`
packages. `Holder<T>` and `hold*` moved to `@loyc/hydral`, `useHeldState` moved to
`@loyc/hydral/react`, and the components from `basic-forms.tsx` became the `e`/`c`/`m` registries
populated by `initUi({ heads: htmlHead })` from `@loyc/hydral-html`.
