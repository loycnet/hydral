import {
    mergeRefs, reactive, type Editors, type ListBoxProps, type MultiListBoxProps,
} from '@loyc/hydral/react';
import { joinClasses, ListBox as HtmlListBox } from '@loyc/hydral-html';
import { useRef, type UIEvent } from 'react';

import { installHtml3dDefaultsOnce } from './defaults.js';
import { useStage3d } from './stage.js';
import { useSurface3d } from './surface.js';

/** 3D-aware ListBox for `@loyc/hydral-html-3d`. Keeps flat readable backgrounds by default
 *  (`containerDefaults.listBox = false`), and supports opt-in lit textured WebGL backdrops with
 *  `scrollSync` via `surface3d` or `<Stage3d containerDefaults={{ listBox: ... }}>`. */
export const ListBox: Editors['ListBox'] = reactive(function ListBox<T>(
    p: ListBoxProps<T> | MultiListBoxProps<T>,
) {
    installHtml3dDefaultsOnce();
    const stage = useStage3d();
    const listRef = useRef<HTMLDivElement | null>(null);
    const surface = !stage ? false
        : p.surface3d !== undefined ? p.surface3d : stage.containerDefaults.listBox;
    const handleRef = useSurface3d(listRef, surface);
    const hasSurface = Boolean(stage && surface);

    const userList = p.htmlList;
    const enhanced = hasSurface
        ? {
            className: joinClasses(p.className, 'h-3d-surface'),
            htmlList: {
                ...userList,
                ref: mergeRefs(listRef, userList?.ref),
                onScroll: (e: UIEvent<HTMLDivElement>) => {
                    userList?.onScroll?.(e);
                    const el = e.currentTarget;
                    handleRef.current?.setScroll(el.scrollLeft, el.scrollTop);
                },
            },
        }
        : undefined;

    if (p.multiple) {
        return enhanced ? <HtmlListBox {...p} {...enhanced}/> : <HtmlListBox {...p}/>;
    }
    return enhanced ? <HtmlListBox {...p} {...enhanced}/> : <HtmlListBox {...p}/>;
});
