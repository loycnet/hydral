# @loyc/hydra-icons-more: more Material icons as path data

[Homepage, with live demos](https://hydra.loyc.net) · [Manual](https://hydra.loyc.net/introduction)

The 3,233 icons of Google's [Material Icons](https://github.com/google/material-design-icons)
(two-tone) and the [Material Symbols](https://fonts.google.com/icons) that Material Icons lacks
(outlined) beyond the 1,000 most popular in
[@loyc/hydra-icons](https://www.npmjs.com/package/@loyc/hydra-icons). Each icon is shipped as its
own ES module (and CommonJS module) of plain SVG path data, so apps bundle only the icons they
import.

## Install

```sh
npm install @loyc/hydra-icons-more
```

## Minimal example

```tsx
import Icon3dRotation from '@loyc/hydra-icons-more/Icon3dRotation';
import { m } from '@loyc/hydra/react';

<m.Icon icon={Icon3dRotation} aria-label="Rotate"/>
```

Module naming and `IconData` layout match `@loyc/hydra-icons` (see its README), so an icon moving
between the two packages keeps the same module name. See
[names.txt](https://github.com/loycnet/hydra/blob/master/@loyc/hydra-icons-more/names.txt) for the
full list, [CONTRIBUTING.md](https://github.com/loycnet/hydra/blob/master/CONTRIBUTING.md) to
regenerate both packages, and the [Hydra repository](https://github.com/loycnet/hydra#readme) for
the full documentation.

## License

The package's code is under the MIT License. The icon data comes from Google's Material Icons and
Material Symbols under the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0);
`scripts/generate.mjs` of `@loyc/hydra-icons` derived each icon module from Google's SVG files by
extracting and joining their path data. The [LICENSE](LICENSE) file holds both licenses' text.
