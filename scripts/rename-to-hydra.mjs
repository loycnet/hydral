// Renames the @holders/* packages to @loyc/hydra*, moving each package folder to match its new
// name: @holders/core becomes @loyc/hydra, and any other @holders/X becomes @loyc/hydra-X. It also
// renames the native demo app (HoldersDemo, com.holdersdemo) and the `holders-` CSS names, and
// points GitHub URLs at loycnet/hydra, except links to the old library at tag v5.0.1.
// It leaves the `Holder` API (`Holder<T>`, `holdValue`, holders.ts...) alone. It can run again
// after merging a branch that still uses the old names; it then renames only what is left.
// Run it in the repository root with `node scripts/rename-to-hydra.mjs`, then `npm install`. It
// stages only the files it changed, and refuses to run while a merge has unresolved conflicts.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const oldFolders = existsSync('@holders') ? readdirSync('@holders') : [];
const packageFolders = new Set(['core', 'html', 'native', 'html-mui', 'html-3d', ...oldFolders]);
const textReplacements = [
    // Package names and the folders named after them, also with escaped slashes in regexes
    [/@holders(\\?\/)core(?![\w-])/g, '@loyc$1hydra'],
    [/@holders(\\?\/)([a-z0-9-]+)/g, '@loyc$1hydra-$2'],
    [/@holders\/\*/g, '@loyc/hydra*'],
    [/@holders\/\$\{/g, '@loyc/${'],
    [/@holders\b/g, '@loyc/hydra'],
    // Package folders named relative to another package folder (e.g. "../core/src/index.ts" in
    // tsconfig.json) or to the folder of all packages (getPackageSourcePath('core/src/index.ts'))
    [/((?:\.\.\/)+|getPackageSourcePath\(')([a-z0-9-]+)\//g, replaceFolderIfPackage],
    [/HoldersDemo/g, 'HydraDemo'],
    // App ids in reverse-domain form, after hydra.loyc.net
    [/com\.holdersdemo/g, 'net.loyc.hydra.demo'],
    [/org\.reactjs\.native\.example\.\$\(PRODUCT_NAME:rfc1034identifier\)/g, 'net.loyc.hydra.demo'],
    [/holders-demo\.apk/g, 'hydra-demo.apk'],
    [/holders-(sheets|node-styles|head|theme)/g, 'hydra-$1'],
    [/HOLDERS_BENCH/g, 'HYDRA_BENCH'],
    [/holdersJsx/g, 'hydraJsx'],
    [/qwertie\/holders\b(?!\/(tree|blob)\/v5\.0\.1)/g, 'loycnet/hydra'],
    [/holders-workspace/g, 'hydra-workspace'],
    [/\bHolders( MUI| 3D)? Demo\b/g, 'Hydra$1 Demo'],
    [/\bholders' own\b/g, "Hydra's own"],
];
// History that must keep the old names: a quote in docs/design/decisions.md, and the entry
// recording the rename
const keptText = /^.*D:\\holders\\@holders.*$|^## .*`@holders\/\*` becomes[\s\S]*?(?=^## |$(?![\s\S]))/gm;
const thisScript = path.basename(import.meta.filename);
const binaryExtensions = /\.(png|jpe?g|gif|ico|webp|jar|keystore|ttf|otf|woff2?)$/i;

if (runGit('ls-files', '-u'))
    throw new Error('Resolve the merge conflicts first: rename-to-hydra.mjs stages the files it changes.');
const trackedFiles = runGit('ls-files', '-z').split('\0').filter(file => file && existsSync(file));
const moves = trackedFiles.map(file => [file, getNewPath(file)]).filter(([file, newFile]) => newFile !== file);
const collisions = moves.filter(([, newFile]) => existsSync(newFile));
if (collisions.length)
    throw new Error('These files would replace files that exist:\n'
        + collisions.map(move => move.join(' -> ')).join('\n'));

const changedFiles = trackedFiles.filter(replaceTextIfNeeded);
for (const [file, newFile] of moves) {
    mkdirSync(path.dirname(newFile), { recursive: true });
    renameSync(file, newFile);
}
for (const folder of ['@holders', ...trackedFiles.map(file => path.dirname(file))])
    removeEmptyFolders(folder);
const stagedPaths = [...changedFiles, ...moves.flat()];
if (stagedPaths.length)
    execFileSync('git', ['add', '-A', '--pathspec-from-file=-', '--pathspec-file-nul'],
        { input: stagedPaths.join('\0') });

function runGit(...args) {
    return execFileSync('git', args, { encoding: 'utf8' });
}

/** Applies `textReplacements` to `file`, except to `keptText`, and returns true if it changed. */
function replaceTextIfNeeded(file) {
    const isSkipped = binaryExtensions.test(file) || ['package-lock.json', thisScript].includes(path.basename(file));
    let isChanged = false;
    if (!isSkipped) {
        const text = readFileSync(file, 'utf8');
        let newText = '', start = 0;
        for (const kept of text.matchAll(keptText)) {
            newText += replaceText(text.slice(start, kept.index)) + kept[0];
            start = kept.index + kept[0].length;
        }
        newText += replaceText(text.slice(start));
        isChanged = newText !== text;
        if (isChanged)
            writeFileSync(file, newText);
    }
    return isChanged;
}

function replaceText(text) {
    return textReplacements.reduce((current, [pattern, replacement]) => current.replace(pattern, replacement), text);
}

function getNewPath(file) {
    return file
        .replace(/^@holders\/([a-z0-9-]+)\//, (_, folder) => `@loyc/${getNewFolder(folder)}/`)
        .replace(/HoldersDemo/g, 'HydraDemo')
        .replace(/\/com\/holdersdemo\//, '/net/loyc/hydra/demo/');
}

function replaceFolderIfPackage(match, before, folder) {
    return packageFolders.has(folder) ? before + getNewFolder(folder) + '/' : match;
}

function getNewFolder(oldFolder) {
    return oldFolder === 'core' ? 'hydra' : 'hydra-' + oldFolder;
}

/** Removes `folder` and its subfolders if they hold no files (e.g. only empty folders that
 *  moveFileIfNeeded left behind), and returns true if it removed `folder`. */
function removeEmptyFolders(folder) {
    if (!existsSync(folder) || folder === '.')
        return false;
    const entries = readdirSync(folder, { withFileTypes: true });
    const isEmpty = entries.every(entry => entry.isDirectory() && removeEmptyFolders(path.join(folder, entry.name)));
    if (isEmpty)
        rmdirSync(folder);
    return isEmpty;
}
