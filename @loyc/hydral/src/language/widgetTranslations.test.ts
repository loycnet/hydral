// @vitest-environment node
/// <reference types="node" />
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, test } from 'vitest';

import { colorTranslations } from './colorTranslations.js';
import { dateTranslations } from './dateTranslations.js';
import { widgetTranslations } from './widgetTranslations.js';

const allTranslations = { ...widgetTranslations, ...dateTranslations, ...colorTranslations };

const languages = ['de', 'es', 'fr', 'ja', 'ko', 'pt', 'ru', 'zh'];

describe('T54 widgetTranslations', () => {
    test('translates each phrase into every language, keeping its placeholders', () => {
        for (const [phrase, translations] of Object.entries(allTranslations)) {
            expect(Object.keys(translations).sort(), phrase).toEqual(languages);
            for (const translation of Object.values(translations)) {
                expect(typeof translation === 'string' && translation !== '', phrase).toBe(true);
                expect(getPlaceholders(String(translation)), phrase).toEqual(getPlaceholders(phrase));
            }
        }
    });

    test('has exactly the phrases that the widgets of core and the heads pass to t()', () => {
        const phrases = findTranslatedPhrases(fileURLToPath(new URL('../../../', import.meta.url)));
        expect(phrases.filter(phrase => !(phrase in allTranslations))).toEqual([]);
        expect(Object.keys(allTranslations).filter(phrase => !phrases.includes(phrase))).toEqual([]);
    });
});

function getPlaceholders(text: string): string[] {
    return (text.match(/\{\w+\}/g) ?? []).sort();
}

/** Finds the literal first arguments of `t()` calls in the sources (not tests) of the packages in
 *  `packagesFolder`. A call whose first argument is not a literal fails the test, since it could
 *  not be checked. */
function findTranslatedPhrases(packagesFolder: string): string[] {
    const phrases: string[] = [];
    for (const packageName of readdirSync(packagesFolder)) {
        const srcFolder = join(packagesFolder, packageName, 'src');
        if (existsSync(srcFolder)) {
            addPhrasesInFolder(srcFolder);
        }
    }
    return phrases;

    function addPhrasesInFolder(folder: string) {
        for (const entry of readdirSync(folder, { withFileTypes: true })) {
            const path = join(folder, entry.name);
            if (entry.isDirectory()) {
                addPhrasesInFolder(path);
            } else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
                const code = readFileSync(path, 'utf8');
                for (const call of code.matchAll(/(?<![\w.$]|function )t\(\s*(?:'([^']*)'|(.))/g)) {
                    expect(call[1], `t() in ${path} should take a literal phrase`).toBeDefined();
                    phrases.push(call[1]);
                }
            }
        }
    }
}
