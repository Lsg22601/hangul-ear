import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import AuthGate from './components/AuthGate';
import DialogHost from './components/Dialog';
import './styles.css';
import './lib/appearance';
import './lib/pwa';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthGate>
      <App />
    </AuthGate>
    <DialogHost />
  </StrictMode>,
);
