/** @jsxImportSource @holders/core/jsx */
// This file's lowercase tags become widgets (see @holders/core/jsx), as head-neutral code that was
// written as HTML would use them.
import { createElement } from 'react';

/** A section written with HTML-like tags. */
export function HtmlLikeSection() {
    return <div>
        <h3>HTML-like JSX</h3>
        <p>
            This paragraph has <b>bold</b>, <i>italic</i>, <u>underlined</u>, <code>code</code> and
            {' '}<mark>marked</mark> text.<br/>A line break comes before this sentence.
        </p>
        {/* Made as a library would make it: this <i> reaches React Native as a tag, and becomes an
            m.Span only because App.tsx turns on globallyReplaceElementCreation */}
        <p>{createElement('i', null, 'This sentence comes from React.createElement.')}</p>
    </div>;
}
