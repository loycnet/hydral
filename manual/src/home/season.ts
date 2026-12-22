import { useSyncExternalStore } from 'react';

// The homepage's Christmas variant. The season is an attribute of <html>, which the page's styles
// select, and `chooseSeasonScript` sets it before the page first shows, so the server-rendered page
// is the same in both variants and does not flash the wrong one.

export type Season = 'christmas' | 'regular';

const storageKey = 'hydra-season';

/** Sets the season that the reader chose, or Christmas in December. */
export function chooseSeason(): void {
    let chosen: string | null = null;
    try {
        chosen = localStorage.getItem(storageKey);
    } catch {
        // The reader may have blocked the site's storage
    }
    setSeason(chosen === 'christmas' || chosen === 'regular' ? chosen
        : new Date().getMonth() === 11 ? 'christmas' : 'regular');
}

/** Runs `chooseSeason` without the page's scripts. */
export const chooseSeasonScript = `(function () {
    var chosen = null;
    try { chosen = localStorage.getItem('${storageKey}'); } catch (e) {}
    document.documentElement.dataset.season = chosen === 'christmas' || chosen === 'regular' ? chosen
        : new Date().getMonth() === 11 ? 'christmas' : 'regular';
})();`;

/** Sets the season, and remembers it for the reader's next visit. */
export function saveSeason(season: Season): void {
    try {
        localStorage.setItem(storageKey, season);
    } catch {
        // Then it lasts for this visit
    }
    setSeason(season);
}

/** Gets the season, or undefined on the server and while the page starts. */
export function useSeason(): Season | undefined {
    return useSyncExternalStore(subscribe, getSeason, () => undefined);
}

const listeners = new Set<() => void>();

function setSeason(season: Season) {
    document.documentElement.dataset.season = season;
    for (const listener of listeners)
        listener();
}

function getSeason() {
    return document.documentElement.dataset.season as Season | undefined;
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}
