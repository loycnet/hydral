import GlobalStyles from '@mui/material/GlobalStyles';
import type { Theme } from '@mui/material/styles';

/** The color sets of MUI's palette that the HTML head's buttons and steppers also have (see
 *  `getButtonColorProperties`), besides `default`, `primary` and `error`, which follow
 *  `--h-btn-default`, `--h-accent` and `--h-error`. */
const buttonColorSets = ['secondary', 'warning', 'info', 'success'] as const;

/** Sets the HTML head's color variables (`--h-text`, `--h-accent` and the like; see its
 *  defaults.ts) on the page from the palette of the MUI theme, so that the widgets that the MUI head
 *  takes from the HTML head (scroll bars, split panes, steppers, InfoTips, separators) match the
 *  theme, also in dark mode. Render it inside MUI's `ThemeProvider`. */
export function HtmlHeadColors() {
    return <GlobalStyles styles={(theme: Theme) => ({ ':root': getHtmlHeadColors(theme) })}/>;
}

/** Gets the HTML head's color variables for a MUI theme (see `HtmlHeadColors`). */
export function getHtmlHeadColors(theme: Theme): Record<string, string> {
    const p = theme.palette;
    const colors: Record<string, string> = {
        '--h-text': p.text.primary,
        '--h-muted': p.text.secondary,
        '--h-line': p.divider,
        '--h-field': p.background.paper,
        '--h-background': p.background.default,
        '--h-accent': p.primary.main,
        '--h-accent-text': p.primary.contrastText,
        '--h-error': p.error.main,
        '--h-warning': p.warning.main,
        '--h-btn-default': p.mode === 'dark' ? p.grey[800] : p.grey[200],
        '--h-btn-default-text': p.text.primary,
    };
    for (const name of buttonColorSets) {
        colors[`--h-btn-${name}`] = p[name].main;
        colors[`--h-btn-${name}-text`] = p[name].contrastText;
    }
    return colors;
}
