const darkColors: Record<string, string> = {
    '--h-text': '#e3e3e3', '--h-muted': '#a8adb5', '--h-line': '#5a5f68', '--h-field': '#26282c',
    '--h-background': '#1b1b1d', '--h-btn-default': '#3a3d43', '--h-btn-default-text': '#e3e3e3',
};

/** Gets the style of an element that contains the HTML head's widgets, which are light by default.
 *  */
export function getPageColors(isDark: boolean): Record<string, string> {
    return { colorScheme: isDark ? 'dark' : 'light', ...isDark && darkColors };
}
