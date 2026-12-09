import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { startPwa } from './toolkit/pwa/runtime';
import './styles.css';
import { Toolkit } from './toolkit/shell';

startPwa();

const root = document.getElementById('root');
if (!root) throw new Error('App root not found.');
createRoot(root).render(<StrictMode><Toolkit /></StrictMode>);
