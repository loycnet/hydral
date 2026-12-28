import type { MountDemo } from '../heads/demoHost';

/** The heads that examples can be shown in, by the names of their modules in the heads folder, with
 *  the labels of their tabs. */
export const headLabels = {
    html: 'HTML', mui: 'MUI', '3d': '3D', native: 'React Native', terminal: 'Terminal', custom: 'Custom',
};

export type HeadName = keyof typeof headLabels;

export const headNames = Object.keys(headLabels) as HeadName[];

/** A module in the heads folder: a head's, or the homepage's own custom head. */
export type HeadBundle = HeadName | 'customHome';

export const headBundles: readonly HeadBundle[] = [...headNames, 'customHome'];

/** Loads a head's bundle, once, from the folder where scripts/buildHeads.mts puts them. */
export async function loadHead(name: HeadBundle, baseUrl: string): Promise<MountDemo> {
    const module: { mountDemo: MountDemo } = await import(/* webpackIgnore: true */ `${baseUrl}heads/${name}/index.js`);
    return module.mountDemo;
}
