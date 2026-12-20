import type { Head } from '@holders/core/react';

import { ButtonBar } from './ButtonBar.js';
import { ComboBox } from './ComboBox.js';
import { ListBox } from './ListBox.js';
import { ContextMenu, Menu, MenuButton } from './Menu.js';
import { Modal } from './Modal.js';
import { Select } from './Select.js';
import { TabPanels, Tabs, TabStrip } from './Tabs.js';

/** Popups, menus, dialogs, tabs, lists, drop-downs and combo boxes (milestone M2). */
export const overlayWidgets = {
    e: { ListBox, Select, ComboBox },
    c: { Modal, Tabs, TabPanels, ButtonBar },
    m: { Menu, MenuButton, ContextMenu, TabStrip },
} satisfies Head;
