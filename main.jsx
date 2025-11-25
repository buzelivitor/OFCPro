import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles.css'

createRoot(document.getElementById('root')).render(<App />)

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/src/sw.js').then(reg => {
      console.log('Service worker registered.', reg);
    }).catch(err => console.log('Service worker registration failed:', err));
  });
}
