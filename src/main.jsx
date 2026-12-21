import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { store } from './app/store';
import ErrorBoundary from './components/ErrorBoundary';
import App from './App';
import { initMonitoring } from './utils/monitoring';
import { initAnalytics } from './utils/analytics';

// After a new release the old page files are gone. If an open tab asks for one, reload once to get the new release.
window.addEventListener('vite:preloadError', (event) => {
  if (sessionStorage.getItem('gx-reloaded-for-update')) return;
  sessionStorage.setItem('gx-reloaded-for-update', '1');
  event.preventDefault();
  window.location.reload();
});
window.addEventListener('load', () => setTimeout(() => sessionStorage.removeItem('gx-reloaded-for-update'), 10000));

initMonitoring();
initAnalytics();
// The product page adds its own Product data once it loads; drop the ready-made copy so it isn't there twice.
document.querySelectorAll('script[data-prerender="product"]').forEach((el) => el.remove());

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </BrowserRouter>
    </Provider>
  </React.StrictMode>
);