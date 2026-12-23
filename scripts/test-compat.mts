// Runs the tests of the core and the heads for browsers with another version of React, or with Preact
// in place of React: `npm run test:compat`, or `npm run test:compat -- react18 [vitest arguments]`.
// It installs each version in a folder of its own, .compat/<name>, for vitest.compat.config.ts.
import { execSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const { devDependencies } = JSON.parse(readFileSync('package.json', 'utf8'));
const mui = JSON.parse(readFileSync('@loyc/hydral-html-mui/package.json', 'utf8'));
const shared = {
    '@testing-library/dom': devDependencies['@testing-library/dom'],
    'mobx-react-lite': devDependencies['mobx-react-lite'],
};
const preact = {
    // These stand in for React in packages that import it, such as mobx-react-lite
    react: 'npm:@preact/compat@^18.3.2', 'react-dom': 'npm:@preact/compat@^18.3.2',
    '@testing-library/preact': '^3.2.6', ...shared,
};
const targets: Record<string, Record<string, string>> = {
    react18: {
        react: '^18.3.1', 'react-dom': '^18.3.1', '@testing-library/react': devDependencies['@testing-library/react'],
        ...shared, ...mui.devDependencies,
    },
    preact10: { preact: '^10.29.8', ...preact },
    preact11: { preact: '^11.3.0', ...preact },
};

const args = process.argv.slice(2);
const names = args[0] in targets ? [args.shift()!] : Object.keys(targets);
const failed = names.filter(name => {
    install(name);
    console.log(`\n${name}:`);
    return spawnSync('npx', ['vitest', 'run', '--config', 'vitest.compat.config.ts', ...args],
                     { stdio: 'inherit', shell: true, env: { ...process.env, COMPAT: name } }).status !== 0;
});
if (failed.length) {
    console.error(`Tests failed with ${failed.join(', ')}`);
    process.exitCode = 1;
}

/** Installs a target's packages, unless it has them already. */
function install(name: string) {
    const folder = `.compat/${name}`, file = `${folder}/package.json`;
    const text = JSON.stringify({ private: true, dependencies: targets[name] }, undefined, 2);
    if (!existsSync(`${folder}/node_modules`) || readFileSync(file, 'utf8') !== text) {
        mkdirSync(folder, { recursive: true });
        writeFileSync(file, text);
        execSync('npm install --no-audit --no-fund --legacy-peer-deps', { cwd: folder, stdio: 'inherit' });
    }
}
