import React from 'react';
import {createRoot} from 'react-dom/client';
import './components.css';
import '../style.css';
import '@fontsource-variable/geist';
import Workspace from './Workspace.jsx';
import './layout.css';
createRoot(document.getElementById('app')).render(<React.StrictMode><Workspace/></React.StrictMode>);
