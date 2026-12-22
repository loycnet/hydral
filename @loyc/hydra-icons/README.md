# @loyc/hydra-icons: Material icons as path data

[Homepage, with live demos](https://hydra.loyc.net) · [Manual](https://hydra.loyc.net/introduction)

The 1,000 most popular of Google's [Material Icons](https://github.com/google/material-design-icons)
(two-tone) and the [Material Symbols](https://fonts.google.com/icons) that Material Icons lacks
(outlined) — covering about 90% of usage by Google's numbers — shipped as plain SVG path data with
no runtime SVG parsing. The other 3,233 icons are in
[@loyc/hydra-icons-more](https://www.npmjs.com/package/@loyc/hydra-icons-more) with the same module
naming. Each icon is its own ES module (and CommonJS module), so apps bundle only the icons they
import, even with bundlers that do not tree-shake (such as React Native's Metro).

## Install

```sh
npm install @loyc/hydra-icons
```

## Minimal example

```tsx
import CheckCircle from '@loyc/hydra-icons/CheckCircle';
import { m } from '@loyc/hydra/react';

<m.Icon icon={CheckCircle}/>                           // hidden from screen readers
<m.Icon icon={CheckCircle} aria-label="Done" size={32}/>
```

`m.Icon` from [@loyc/hydra](https://www.npmjs.com/package/@loyc/hydra) draws an icon in the color
of the surrounding text in any head: as an SVG drawing in the HTML, MUI, and React Native heads,
and as the icon's `terminalText` (or `terminalEmoji`) in `@loyc/hydra-tui`.

## Icon data and naming

Each module's default export is an `IconData` (imported from `@loyc/hydra/react` by the `.d.ts`
declarations, so install `@loyc/hydra` to type them):

- `layers`: paths filled with the nonzero rule, bottom first. Omitted `color` uses `currentColor`;
  `color: 'faint'` marks the secondary layer of a two-tone icon (`--h-icon-faint`, default `0.3`).
- `viewBox`: coordinate space of the paths (`'0 0 24 24'` when omitted; Material Symbols use
  `'0 -960 960 960'`).
- `terminalText` and optional `terminalEmoji`: terminal representation (at most two cells wide).

Module names are the Material names in PascalCase (`check_circle` -> `CheckCircle`). Names that
would start with a digit get the prefix `Icon` (`3d_rotation` -> `Icon3dRotation`, `10k` ->
`Icon10k`). Material Icons' `addchart` is omitted because its PascalCase name would collide with
`add_chart` (`AddChart`). See
[names.txt](https://github.com/loycnet/hydra/blob/master/@loyc/hydra-icons/names.txt) for the full
list, [CONTRIBUTING.md](https://github.com/loycnet/hydra/blob/master/CONTRIBUTING.md) to regenerate
icons from source, and the [Hydra repository](https://github.com/loycnet/hydra#readme) for the full
documentation.

## License

The package's code is under the MIT License. The icon data comes from Google's Material Icons and
Material Symbols under the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0);
`scripts/generate.mjs` derived each icon module from Google's SVG files by extracting and joining
their path data. The [LICENSE](LICENSE) file holds both licenses' text.
