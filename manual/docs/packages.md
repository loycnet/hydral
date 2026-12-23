---
title: Packages
---

# Packages


| Package / subpath | Role |
|---|---|
| `@loyc/hydra` | Works without React: `Holder<T>`, `hold*` helpers, `Unit`, number parsing/formatting, `Message` / `ValidationIssues`, and translation (`t`, `makeTranslator`, `widgetTranslations`). |
| `@loyc/hydra/react` | Widget contracts, `e`/`c`/`m`/`s` registries, `initUi()`, contexts, `useHeldState`, `reactive()`, `dummyReactivityAdapter`, `simpleReactivityAdapter`, `MessageBox`, and head-neutral hooks. |
| `@loyc/hydra/react/plain` | Registers all plain composite widgets (`DateBox`, `TimeBox`, `DateTimeBox`, color pickers) lazily; individual modules (`@loyc/hydra/react/dateBox`, etc.) are also importable directly. |
| `@loyc/hydra/css` | Works without React: cross-head style language types, `compileStyleSheets()` / `compileNodeStyle()` for browser heads, and `StyleEngine` for non-browser heads. |
| `@loyc/hydra/mobx` | `mobxReactivityAdapter` for MobX + `mobx-react-lite`. |
| `@loyc/hydra/jsx` | Optional JSX runtime (`"jsxImportSource": "@loyc/hydra/jsx"`) turning HTML-like tags (`<b>`, `<div>`, `<table>`, etc.) into Hydra widgets. |
| `@loyc/hydra-html` | HTML head (`htmlHead` and `htmlStructureHead`), compiled to CSS `@layer` rules. Requires React `>=18`. |
| `@loyc/hydra-html-mui` | Material UI 9 head (`htmlMuiHead`), built on `htmlStructureHead` and themed by MUI `ThemeProvider`. Requires `@mui/material >=9.6` and Emotion. |
| `@loyc/hydra-html-3d` | *Experimental* 3D-backdrop head (`html3dHead`, `<Stage3d>`): Three.js lit bump-mapped backdrops, bezel lights, parallax, and leaning split panes over `@loyc/hydra-html`. |
| `@loyc/hydra-native` | React Native head (`nativeHead`), styled by `StyleEngine`. Requires React `>=19`, React Native `>=0.82` (New Architecture), and `react-native-svg`. |
| `@loyc/hydra-tui` | Terminal head (`tuiHead`, `renderTui`) for Node.js `>=22.12` (including over SSH), with mouse, hover, and joined box-drawing borders. Requires React `>=19.3`. |
| `@loyc/hydra-icons` | The 1,000 most popular Material Icons / Material Symbols as per-icon path modules (`IconData`) for `m.Icon`. |
| `@loyc/hydra-icons-more` | The remaining 3,233 Material Icons / Material Symbols in the same per-icon format. |

The icon packages are in a repository of their own, [loycnet/hydra-icons](https://github.com/loycnet/hydra-icons).

## Migrating from `holders` 5.0.1

`holders` 5.0.1 (preserved at git tag
[`v5.0.1`](https://github.com/qwertie/holders/tree/v5.0.1)) was split into the `@loyc/hydra*`
packages. `Holder<T>` and `hold*` moved to `@loyc/hydra`, `useHeldState` moved to
`@loyc/hydra/react`, and the components from `basic-forms.tsx` became the `e`/`c`/`m` registries
populated by `initUi({ heads: htmlHead })` from `@loyc/hydra-html`.
