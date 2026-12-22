import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { PlacementSuiteProvider } from './store/PlacementSuiteProvider';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <PlacementSuiteProvider>
        <App />
      </PlacementSuiteProvider>
    </BrowserRouter>
  </StrictMode>,
);
