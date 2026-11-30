import { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { authApi, getAuthToken } from './api/authApi';
import { AppRoutes } from './routes';


export function App() {
  useEffect(() => {
    if (getAuthToken()) {
      void authApi.getMe().catch(error => console.warn('Unable to refresh current account.', error));
    }
  }, []);

  return (
    <BrowserRouter>
        <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
