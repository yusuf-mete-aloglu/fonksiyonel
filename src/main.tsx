import { StrictMode, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { startPwa } from './toolkit/pwa/runtime';
import './styles.css';

const App = lazy(() => import('./toolkit/shell').then(({ Toolkit }) => ({ default: Toolkit })));

startPwa();

const root = document.getElementById('root');
if (!root) throw new Error('App root not found.');
createRoot(root).render(<StrictMode><Suspense><App /></Suspense></StrictMode>);
