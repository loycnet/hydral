/** A prop as a table shows it. */
export interface PropInfo {
    /** Its name, followed by `?` if it is optional. */
    name: string;
    /** Its type, as TypeScript. */
    type: string;
    description: string;
}

/** Props under a row that collapses them: those inherited from an interface, or those that a head
 *  adds. */
export interface PropGroup {
    /** The interface that declares the props. */
    from?: string;
    head?: { label: string; packageName: string };
    /** Whether the group is collapsed at first. */
    isCollapsed: boolean;
    props: PropInfo[];
}

/** What `PropsTable` shows, which scripts/generatePages.mts writes in the pages of the widgets. */
export interface PropsTableData {
    /** The props that the widget shares with few others, or none. */
    own: PropInfo[];
    groups: PropGroup[];
    /** The pages of the types that the table mentions. */
    links: Record<string, string>;
}
