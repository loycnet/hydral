# Design decisions

## 2026-12-16: the workspace layout, and `holders` starting over as `@holders/core`

The repo became an npm workspace so that one repository can hold the renderer-neutral core and
the "heads" that render widgets with it (`@holders/html`, later `@holders/mui`).

> **D1.** Where do the packages go?
>
> "I don't mean to call the repo that: not D:\@holders but D:\holders\@holders"
>
> **P4.** A private workspace-root package.json, with the core and each head in a folder named
> after its package?
>
> "P4: yes, except I'm inclined to do a "full reset" in order to reset the version number to
> 1.0.0: retire the holders package (5.0.1 after bug fixes) and replace it with a reformed copy
> in @holders/core"
>
> **D4.** Ship ES modules only, or ES modules and CommonJS?
>
> "both ESM and CommonJS"
>
> **D5.** Drop the minified `.min.js` files and uglify-js?
>
> "yes, beyond a couple of modules it's horrible to have min.js and js files beside the ts files"

As a result:

- `holders` 5.0.1 (git tag `v5.0.1`) is the last release of `holders`. `@holders/core` starts at
  1.0.0.
- Each package's folder is named after the package: `@holders/core`, `@holders/html`.
- `scripts/build-package.mjs` compiles each package twice, into `dist/esm` and `dist/cjs`; nothing
  is written next to the sources.
- D6 (decided without asking; revisit if wrong): `basic-forms.tsx` and its demo went to
  `@holders/html` rather than `@holders/core`, because the core is meant to be renderer-neutral.
  `@holders/html` starts at 0.1.0 because its contents will be replaced.
- `@holders/html` uses React's automatic JSX runtime, which requires React 16.14 or later.
- The build uses TypeScript 5.9 with `moduleResolution: node10` for CommonJS output, because
  TypeScript 5.9 rejects bundler resolution with CommonJS output. TypeScript 7.0 is out, but it
  has removed node10 and accepts bundler instead (tested with 7.0.2), so upgrading means changing
  one flag in `scripts/build-package.mjs`.
