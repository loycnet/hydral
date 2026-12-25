// @vitest-environment node
import { getLanguage, setLanguage, t } from '@loyc/hydral';
import { initUi } from '@loyc/hydral/react';
import { expect, test } from 'vitest';

import { tuiHead } from './head.js';

// This file must not import a color editor of the core, which would add these translations too
test('Regression_2026_12: tuiHead translates the phrases of its own ColorWheel and ColorBar', () => {
    const language = getLanguage();
    initUi({ heads: tuiHead, language: 'de' });
    try {
        expect([t('Hue'), t('Opacity'), t('Search')]).toEqual(['Farbton', 'Deckkraft', 'Suchen']);
    } finally {
        setLanguage(language);
    }
});
