import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createContainer } from './composition/container';
import { App } from './ui/App';
import './ui/styles.css';

const container = createContainer();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App container={container} />
  </StrictMode>,
);
