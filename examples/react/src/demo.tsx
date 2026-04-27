import React from 'react';
import { createRoot } from 'react-dom/client';
import { UploadDemo } from './UploadDemo';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <UploadDemo />
  </React.StrictMode>,
);