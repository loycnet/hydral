import { type LinkProps, type ProgressBarProps, reactive } from '@loyc/hydral/react';
import { getProgress, mergeProps } from '@loyc/hydral/impl';
import LinearProgress from '@mui/material/LinearProgress';
import MuiLink from '@mui/material/Link';

import { useMuiStyle } from '../css/styling.js';

/** A bar that fills as a task progresses: a determinate MUI `LinearProgress`, which tells screen
 *  readers `value` and `max` rather than a percentage (see `getProgress`). */
export const ProgressBar = reactive(function ProgressBar(p: ProgressBarProps) {
    const progress = getProgress(p);
    // The `color` attribute of a `<div>` is not one of MUI's colors
    const { color: _, ...root } = mergeProps(p.htmlDiv, useMuiStyle('ProgressBar', p));
    return (
        <LinearProgress {...root} variant="determinate"
                        value={progress.fraction * 100} {...p.muiLinearProgress} id={p.id}
                        {...progress.attributes}/>
    );
});

/** A link: a MUI `Link`, which is an `<a href>`. `newTab` opens it in a new tab
 *  (`target="_blank"`). */
export const Link = reactive(function Link(p: LinkProps) {
    return (
        <MuiLink {...mergeProps(p.htmlAnchor, useMuiStyle('Link', p))} {...p.muiLink} id={p.id} href={p.href}
                 {...p.newTab && { target: '_blank', rel: 'noopener' }}>
            {p.children}
        </MuiLink>
    );
});
