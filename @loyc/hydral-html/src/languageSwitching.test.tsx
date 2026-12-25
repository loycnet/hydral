import { getLanguage, holdValue, setLanguage } from '@loyc/hydral';
import { e, initUi, simpleReactivityAdapter } from '@loyc/hydral/react';
import { act, render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { htmlHead } from './head.js';

// As the manual's page about translation shows
test('widgets show another language when it changes, if a translator reads it from a box', () => {
    const originalLanguage = getLanguage(), language = simpleReactivityAdapter.box('en');
    const watchLanguage = () => {
        language.get();
        return undefined;
    };
    initUi({ heads: htmlHead, reactivity: simpleReactivityAdapter, language: 'en', translators: [watchLanguage] });
    try {
        render(<e.TextBox label="Name" value={holdValue('')} tooltip="Your full name"/>);
        expect(screen.getByLabelText('More information')).toBeTruthy();
        act(() => {
            setLanguage('de');
            language.set('de');
        });
        expect(screen.getByLabelText('Weitere Informationen')).toBeTruthy();
    } finally {
        setLanguage(originalLanguage);
    }
});
