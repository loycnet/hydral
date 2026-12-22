# @loyc/hydra-icons: Material icons as path data

The 1000 most popular of Google's [Material Icons](https://github.com/google/material-design-icons)
(two-tone) and the [Material Symbols](https://fonts.google.com/icons) that Material Icons lacks
(outlined), which get about 90% of the use, by Google's numbers, as plain SVG path data, with no
SVG markup to parse at run time. The other 3233 icons are in
[@loyc/hydra-icons-more](https://www.npmjs.com/package/@loyc/hydra-icons-more), whose modules are
named the same way. Each icon is an ES module (and a CommonJS module), so an app bundles only the
icons it imports, even with a bundler that does not tree-shake, such as React Native's Metro.

```sh
npm install @loyc/hydra-icons
```

```tsx
import CheckCircle from '@loyc/hydra-icons/CheckCircle';
import { m } from '@loyc/hydra/react';

<m.Icon icon={CheckCircle}/>              // hidden from screen readers
<m.Icon icon={CheckCircle} aria-label="Done" size={32}/>
```

`m.Icon` from [@loyc/hydra](https://www.npmjs.com/package/@loyc/hydra) draws an icon in the color
of the text around it, in any head: an SVG drawing in the HTML, MUI and React Native heads, and
the icon's terminal text (or emoji) in the terminal head.

Each module's default export is an `IconData` (a type of `@loyc/hydra/react`, which the modules'
declarations import, so install `@loyc/hydra` to type them):

- `layers`: the paths to fill with the nonzero rule, bottom first. A layer without a `color` has
  the color of the text; `color: 'faint'` marks the secondary layer of a two-tone icon, which
  Google draws at 30% opacity (`m.Icon` takes the opacity from the style sheet's
  `--h-icon-faint`).
- `viewBox`: the coordinate space of the paths, `'0 0 24 24'` when omitted. Icons from Material
  Symbols keep Google's coordinates, `'0 -960 960 960'`.
- `terminalText`: text, at most two cells wide, that stands for the icon in a text terminal.
- `terminalEmoji`: an emoji that stands for the icon in a terminal that shows emoji, for some
  icons.

Module names are the Material names in PascalCase: `check_circle` is `CheckCircle`. Names that
would start with a digit get the prefix `Icon`: `3d_rotation` is `Icon3dRotation` and `10k` is
`Icon10k`. Material Icons' `addchart` is left out, because its module name would differ from
that of `add_chart` (`AddChart`) only in case.
[names.txt](https://github.com/loycnet/hydra/blob/master/@loyc/hydra-icons/names.txt) in the
repository lists the icons of this package.

To regenerate the modules of both packages (in `src/icons`) from the SVG packages in
`devDependencies`, with the terminal text of `terminal.json` (`{ "name": [text, stars, emoji?] }`,
which must have every icon) and the popularity of `popularity.json`, run
`npm run generate -w @loyc/hydra-icons` in the repository root. `scripts/generate.mjs` says how
to refresh `popularity.json` from Google's metadata.

## License

The package's code is under the MIT License. The icon data comes from Google's Material Icons and
Material Symbols, which Google publishes under the
[Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0); `scripts/generate.mjs` derived
each icon module from Google's SVG files by extracting and joining their path data. The
[LICENSE](LICENSE) file holds both licenses' text.
