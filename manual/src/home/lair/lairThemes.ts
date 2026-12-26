import type { StyleSheet } from '@loyc/hydral/css';
import { installTheme } from '@loyc/hydral/react';

import type { HeadName } from '../../heads';

/** Rules for all heads. */
const common: StyleSheet = {
    '.lair-title': { fontSize: 18, fontWeight: 700 },
    '.lair-reading, .lair-part': { fontWeight: 700, fontSize: 18 },
    '.lair-gauge-name': { fontSize: 13, color: 'var(--h-muted)', overflow: 'hidden' },
    '.lair-gauge': { justifyContent: 'center' },
    '.lair Button': { whiteSpace: 'nowrap', minWidth: 0 },
    '.lair-expander': {
        borderColor: 'transparent', backgroundColor: 'transparent', boxShadow: 'none', padding: 0, minHeight: 0,
        justifyContent: 'flex-start', color: 'var(--h-text)',
    },
    '.lair-cell': { justifyContent: 'center' },
    '.lair-status': { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
};

/** Rules that bring a head's widgets to the places and sizes of the others'. */
const byHead: Partial<Record<HeadName, StyleSheet>> = {
    native: {
        '.lair Button': { minHeight: 36, height: 36, paddingTop: 0, paddingBottom: 0, borderRadius: 10 },
        '.lair-expander': { height: 24, minHeight: 24 },
        '.lair frame': { minHeight: 34, height: 34, borderRadius: 9 },
    },
    terminal: {
        '.lair-expander': { outlineStyle: 'none' },
        '.lair-cell': { justifyContent: 'flex-start' }, // half a row is not possible
    },
};

type Palette = Partial<Record<'background' | 'field' | 'line' | 'text' | 'muted' | 'accent' | 'accent-text'
    | 'popup' | 'btn-default' | 'btn-default-text', string>>;

/** Colors by head, for dark and light pages, so that readers notice that the head changed. MUI's
 *  come from its theme, and the 3D head's from its lighting. */
const palettes: Partial<Record<HeadName, { dark: Palette; light: Palette }>> = {
    html: {
        dark: { background: '#1d2126', field: '#13161a', line: '#414a54', text: '#e8eaed', muted: '#9aa6b2',
                accent: '#ff8a3d', 'accent-text': '#1a0f06', 'btn-default': '#333a43', 'btn-default-text': '#e8eaed' },
        light: { background: '#faf7f2', field: '#ffffff', line: '#c6bdb0', text: '#211c17', muted: '#6d6358',
                 accent: '#b4481a', 'accent-text': '#ffffff', 'btn-default': '#ece5da', 'btn-default-text': '#211c17' },
    },
    native: {
        dark: { background: '#000000', field: '#1c1c1e', line: '#3a3a3d', text: '#f5f5f7', muted: '#98989f',
                accent: '#0a84ff', 'accent-text': '#ffffff', 'btn-default': '#2c2c2e', 'btn-default-text': '#4da6ff' },
        light: { background: '#f2f2f7', field: '#ffffff', line: '#d1d1d6', text: '#1c1c1e', muted: '#6c6c70',
                 accent: '#007aff', 'accent-text': '#ffffff', 'btn-default': '#ffffff', 'btn-default-text': '#007aff' },
    },
    terminal: {
        dark: { background: '#0a100b', popup: '#101a13', field: '#1a2c20', line: '#3f6b49', text: '#b9e6c0', muted: '#74a57e',
                accent: '#62e07b', 'accent-text': '#06140a', 'btn-default': '#1f3a27', 'btn-default-text': '#b9e6c0' },
        light: { background: '#f3f6ef', popup: '#ebf0e5', field: '#dde7d5', line: '#8aa88c', text: '#17301c', muted: '#567459',
                 accent: '#1f7a37', 'accent-text': '#ffffff', 'btn-default': '#d3e0cb', 'btn-default-text': '#17301c' },
    },
};

/** Gets the style of the panel that has the head's colors. */
export function getLairColors(head: HeadName, isDark: boolean): Record<string, string> {
    const palette = palettes[head]?.[isDark ? 'dark' : 'light'];
    return palette ? {
        backgroundColor: palette.background!, color: palette.text!,
        ...Object.fromEntries(Object.entries(palette).map(([name, color]) => [`--h-${name}`, color])),
    } : {};
}

let isInstalled = false;

/** Installs the lair panel's theme, once: each head has its own copy of this module. */
export function installLairTheme(head: HeadName): void {
    if (!isInstalled) {
        isInstalled = true;
        installTheme(common);
        installTheme(byHead[head] ?? {});
    }
}
