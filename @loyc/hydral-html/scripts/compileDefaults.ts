import { compileStyleSheets, type LayeredStyleSheet, type StyleSheet } from '@loyc/hydral/css';

import { blankSlider, defaultSheets, noRevealButton } from '../src/css/defaults.js';
import { headExtends } from '../src/css/themes.js';

/** Compiles `defaultSheets` into the text of css.ts. */
export function compileDefaults(): string {
    const sheets = Object.entries<StyleSheet>(defaultSheets)
        .map(([layer, sheet]): LayeredStyleSheet => ({ layer, sheet }));
    // Compiles them together, since `headExtends` affects the selectors of all of them
    const css = compileStyleSheets([...sheets, { layer: 'extends', sheet: headExtends }], { onWarning: fail });
    const texts = css.split(/^@layer \w+ \{\n/m).slice(1).map(text => minify(text.replace(/\}\n$/, '')));
    const chunks = [...sheets.map(({ layer }, i) => [layer, texts[i]]), ['noRevealButton', noRevealButton],
                    ['blankSlider', blankSlider]];
    return `// Generated from defaults.ts by \`npm run css\`. Each constant is a chunk of the head's CSS and its place
// among the others (see \`installCss\`).
import type { HeadCss } from './styling.js';
${chunks.map(([name, text], i) => `
export const ${name}Css: HeadCss = [${i}, ${quote(text)}];`).join('')}
`;
}

/** Removes the whitespace that `compileStyleSheets` puts around rules and declarations. */
function minify(css: string): string {
    return css.replace(/^ +([\w-]+): /gm, '$1:').replace(/;\n\}/g, '}').replace(/,\n/g, ',').replace(/ \{\n/g, '{')
              .replace(/ > /g, '>').replace(/\n/g, '');
}

function quote(css: string): string {
    return `'${css.replace(/[\\']/g, '\\$&')}'`;
}

function fail(message: string): never {
    throw new Error(message);
}
