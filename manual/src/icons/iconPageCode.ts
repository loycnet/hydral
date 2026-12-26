/** The module that shows the icon page in a head: './icons' is in heads/compile.ts, and './shared' has
 *  the holders of `iconState`. */
export const iconPageCode = `import { holders } from './shared';
import { IconBrowser } from './icons';
export function Icons() { return <IconBrowser state={holders}/>; }`;
