import type { Head } from '@loyc/hydral/react';

import { ButtonBar } from './panels/ButtonBar.js';
import { ComboBox } from './value-editors/ComboBox.js';
import { ListBox } from './value-editors/ListBox.js';
import { ContextMenu, Menu, MenuButton } from './popups/Menu.js';
import { Modal } from './popups/Modal.js';
import { Select } from './value-editors/Select.js';
import { TabPanels, Tabs, TabStrip } from './panels/Tabs.js';

/** Popups, menus, dialogs, tabs, lists, drop-downs and combo boxes (milestone M2). */
export const overlayWidgets = {
    e: { ListBox, Select, ComboBox },
    c: { Modal, Tabs, TabPanels, ButtonBar },
    m: { Menu, MenuButton, ContextMenu, TabStrip },
} satisfies Head;
