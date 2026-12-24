import { createRoot } from 'react-dom/client';

import { showMode } from './modes.js';

void showMode(createRoot(document.getElementById('app')!), 'HTML');
