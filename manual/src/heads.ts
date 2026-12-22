import type { MountDemo } from '../heads/demoHost';

/** The heads that examples can be shown in, by the names of their modules in the heads folder, with
 *  the labels of their tabs. */
export const headLabels = { html: 'HTML', mui: 'MUI', '3d': '3D', native: 'React Native', terminal: 'Terminal' };

export type HeadName = keyof typeof headLabels;

export const headNames = Object.keys(headLabels) as HeadName[];

/** Loads a head's bundle, once, from the folder where scripts/buildHeads.mts puts them. */
export async function loadHead(name: HeadName, baseUrl: string): Promise<MountDemo> {
    const module: { mountDemo: MountDemo } = await import(/* webpackIgnore: true */ `${baseUrl}heads/${name}/index.js`);
    return module.mountDemo;
}
