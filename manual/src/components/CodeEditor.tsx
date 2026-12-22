import { usePrismTheme } from '@docusaurus/theme-common';
import { Highlight } from 'prism-react-renderer';
import type { CSSProperties, ReactNode } from 'react';
import Editor from 'react-simple-code-editor';

import styles from './Playground.module.css';

export interface CodeEditorProps {
    code: string;
    onChange(code: string): void;
    /** Whether the Tab key indents the code, instead of moving the focus. */
    takesTab: boolean;
}

/** A text area with syntax highlighting. */
export function CodeEditor({ code, onChange, takesTab }: CodeEditorProps): ReactNode {
    const theme = usePrismTheme();
    return (
        <Editor value={code} onValueChange={onChange} highlight={highlight} tabSize={4} padding={16}
                ignoreTabKey={!takesTab} aria-label="Code" className={styles.editor} style={theme.plain as CSSProperties}/>
    );

    function highlight(text: string) {
        return (
            <Highlight code={text} language="tsx" theme={theme}>
                {({ tokens, getLineProps, getTokenProps }) => tokens.map((line, i) => (
                    <span key={i} {...getLineProps({ line })}>
                        {line.map((token, j) => <span key={j} {...getTokenProps({ token })}/>)}
                        {i < tokens.length - 1 && '\n'}
                    </span>
                ))}
            </Highlight>
        );
    }
}
