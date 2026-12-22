# @loyc/hydra-icons-more: more Material icons as path data

The 3233 icons of Google's [Material Icons](https://github.com/google/material-design-icons)
(two-tone) and the [Material Symbols](https://fonts.google.com/icons) that Material Icons lacks
(outlined) beyond the 1000 most popular, which are in
[@loyc/hydra-icons](https://www.npmjs.com/package/@loyc/hydra-icons): plain SVG path data, one
ES module (and CommonJS module) per icon, so an app bundles only the icons it imports.

```sh
npm install @loyc/hydra-icons-more
```

```tsx
import Icon3dRotation from '@loyc/hydra-icons-more/Icon3dRotation';
import { m } from '@loyc/hydra/react';

<m.Icon icon={Icon3dRotation} aria-label="Rotate"/>
```

The modules are named, and their `IconData` is laid out, as in @loyc/hydra-icons (see its README),
so an icon that becomes popular moves from one package to the other without changing its name.
[names.txt](https://github.com/loycnet/hydra/blob/master/@loyc/hydra-icons-more/names.txt) in the
repository lists the icons of this package. `npm run generate -w @loyc/hydra-icons` in the
repository root regenerates both packages.

## License

The package's code is under the MIT License. The icon data comes from Google's Material Icons and
Material Symbols, which Google publishes under the
[Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0); `scripts/generate.mjs` of
@loyc/hydra-icons derived each icon module from Google's SVG files by extracting and joining their
path data. The [LICENSE](LICENSE) file holds both licenses' text.
