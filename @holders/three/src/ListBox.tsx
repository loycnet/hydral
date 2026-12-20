import {
    mergeRefs, reactive, type Editors, type ListBoxProps, type MultiListBoxProps,
} from '@holders/core/react';
import { joinClasses, ListBox as HtmlListBox } from '@holders/html';
import { useRef, type UIEvent } from 'react';

import { installThreeDefaultsOnce } from './defaults.js';
import { useThreeStage } from './stage.js';
import { useThreeSurface } from './surface.js';

/** 3D-aware ListBox for `@holders/three`. Keeps flat readable backgrounds by default
 *  (`containerDefaults.listBox = false`), and supports opt-in lit textured WebGL backdrops with
 *  `scrollSync` via `threeSurface` or `<ThreeStage containerDefaults={{ listBox: ... }}>`. */
export const ListBox: Editors['ListBox'] = reactive(function ListBox<T>(
    p: ListBoxProps<T> | MultiListBoxProps<T>,
) {
    installThreeDefaultsOnce();
    const stage = useThreeStage();
    const listRef = useRef<HTMLDivElement | null>(null);
    const surface = !stage ? false
        : p.threeSurface !== undefined ? p.threeSurface : stage.containerDefaults.listBox;
    const handleRef = useThreeSurface(listRef, surface);
    const hasSurface = Boolean(stage && surface);

    const userList = p.htmlList;
    const enhanced = hasSurface
        ? {
            className: joinClasses(p.className, 'h-three-surface'),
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
