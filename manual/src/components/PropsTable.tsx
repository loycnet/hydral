import 'datatable-tree/datatable.css';

import Link from '@docusaurus/Link';
import { DataTable, useTableConfig, WatchableSet, type DataTableColumn } from 'datatable-tree';
import { useState, type ReactNode } from 'react';

import type { PropGroup, PropInfo, PropsTableData } from '../propsTableData';
import styles from './PropsTable.module.css';

/** A row of the table: a prop, or a group of props. */
interface Row {
    id: string;
    prop?: PropInfo;
    group?: PropGroup;
    children?: Row[];
}

/** The props of a widget: its own, then groups that the reader can collapse. */
export function PropsTable({ own, groups, links }: PropsTableData): ReactNode {
    const rows: Row[] = [...own.map(toRow), ...groups.map(group => {
        const id = group.from ?? group.head!.packageName;
        return { id, group, children: group.props.map(prop => ({ ...toRow(prop), id: `${id}.${prop.name}` })) };
    })];
    const [expanded] = useState(() => {
        const ids = new WatchableSet<string>();
        for (const row of rows) {
            if (row.group && !row.group.isCollapsed)
                ids.add(row.id);
        }
        return ids;
    });
    const columns: DataTableColumn<Row>[] = [
        { name: 'name', heading: 'Prop', width: 190, noSort: true, isTreeCol: true,
          getColSpan: ({ item }) => item.group ? 3 : 1,
          getValue: ({ prop, group }) => prop ? <code>{prop.name}</code> : <GroupHeading {...group!} links={links}/> },
        { name: 'type', heading: 'Type', width: 210, noSort: true,
          getValue: ({ prop }) => prop && linkTypes(prop.type, links) },
        { name: 'description', heading: 'Description', noSort: true,
          getValue: ({ prop }) => prop && renderDocs(prop.description, links) },
    ];
    return (
        <DataTable<Row, string> className={styles.table} columns={columns}
            list={rows} getChildren={row => row.children} getKey={row => row.id} getSelKey={row => row.id}
            expandedParents={expanded} selMode="noSelect"
            renderTreeIndent={function () {
                const { group } = this.item.item;
                return group ? <Expander isExpanded={!!this.isExpanded} label={getGroupLabel(group)}
                                         onToggle={() => toggle(this.item.item.id)}/>
                    : <span className={this.item.depth ? styles.nestedIndent : styles.indent}/>;
            }}
            itemProps={({ item }) => item.group && { className: styles.group }}
            onClickItem={({ item }) => {
                if (item.group)
                    toggle(item.id);
                return 'abort';
            }}/>
    );

    function toggle(id: string) {
        if (!expanded.delete(id))
            expanded.add(id);
    }
}

function toRow(prop: PropInfo): Row {
    return { id: prop.name, prop };
}

function getGroupLabel({ from, head }: PropGroup): string {
    return from ? `Props inherited from ${from}` : `Props for the ${head!.label} head only`;
}

/** The button that shows or hides the props of a group (datatable-tree's own does not tell screen
 *  readers which group it is for, nor whether that is expanded). */
function Expander(p: { isExpanded: boolean; label: string; onToggle(): void }): ReactNode {
    const { icons } = useTableConfig();
    return (
        <button type="button" className={`dtbl-expander ${styles.expander}`} aria-expanded={p.isExpanded}
                aria-label={p.label}
                onClick={e => {
                    e.stopPropagation(); // The row toggles too
                    p.onToggle();
                }}>
            {p.isExpanded ? icons.expanded : icons.collapsed}
        </button>
    );
}

function GroupHeading({ from, head, props, links }: PropGroup & { links: Record<string, string> }): ReactNode {
    const count = <span className={styles.count}>{props.length}</span>;
    return head
        ? <span>{head.label} head only: <code>{`import type {} from '${head.packageName}';`}</code> {count}</span>
        : <span>Inherited from {linkTypes(from!, links)} {count}</span>;
}

/** Shows a type, with links to the pages of the types that it names. */
function linkTypes(type: string, links: Record<string, string>): ReactNode {
    return (
        <code>{type.split(/\b([A-Z]\w+)\b/).map((part, i) =>
            i % 2 && links[part] ? <Link key={i} to={links[part]}>{part}</Link> : part)}</code>
    );
}

/** Shows the text of a doc comment, whose only markup is code in backquotes. */
function renderDocs(text: string, links: Record<string, string>): ReactNode {
    return text.split(/`([^`]+)`/).map((part, i) => i % 2 ? <span key={i}>{linkTypes(part, links)}</span> : part);
}
