import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Explore } from './Explore';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Explore />
  </StrictMode>,
);
