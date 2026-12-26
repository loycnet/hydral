import { type ImageProps, type LinkProps, type ProgressBarProps, reactive } from '@loyc/hydral/react';
import { getProgress } from '@loyc/hydral/impl';

import { imageCss, linkCss, progressBarCss } from '../css/defaultCss.js';
import { installCss, mergeProps, partClass, useWidgetStyle } from '../css/styling.js';

/** A bar that fills as a task progresses: a `<div>` with the role `progressbar` (see `getProgress`)
 *  holding the part `fill`, whose width is the part of the task done. Styled `<div>`s, rather than
 *  a `<progress>`, take the style sheet's rules alike in every browser. */
export const ProgressBar = reactive(function ProgressBar(p: ProgressBarProps) {
    installCss(progressBarCss);
    const progress = getProgress(p);
    return (
        <div {...mergeProps(p.htmlDiv, useWidgetStyle('ProgressBar', p))} id={p.id} {...progress.attributes}>
            <div className={partClass('fill')} style={{ width: `${progress.fraction * 100}%` }}/>
        </div>
    );
});

/** A picture: an `<img>`, whose `object-fit` is the `fit` prop. */
export const Image = reactive(function Image(p: ImageProps) {
    installCss(imageCss);
    const root = mergeProps(p.htmlImg, useWidgetStyle('Image', p));
    return <img {...root} id={p.id} src={p.src} alt={p.alt}
                style={p.fit ? { ...root.style, objectFit: p.fit } : root.style}/>;
});

/** A link: an `<a href>`, so that the browser's ways to open and copy links work. `newTab` opens
 *  it in a new tab (`target="_blank"`). */
export const Link = reactive(function Link(p: LinkProps) {
    installCss(linkCss);
    return (
        <a {...mergeProps(p.htmlAnchor, useWidgetStyle('Link', p))} id={p.id} href={p.href}
           {...p.newTab && { target: '_blank', rel: 'noopener' }}>
            {p.children}
        </a>
    );
});
