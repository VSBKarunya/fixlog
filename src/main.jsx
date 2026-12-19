import { createRoot } from 'react-dom/client';
import { App } from './App.jsx';
import { api } from './api.js';
import { demoApi } from './demo.js';
import './styles.css';

const demo = import.meta.env.MODE === 'demo';
let storage;
if (demo) { try { storage = window.localStorage; } catch { /* demo has a memory fallback */ } }
createRoot(document.getElementById('root')).render(<App service={demo ? demoApi(storage) : api} demo={demo} />);
