import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CatalogPage } from './pages/CatalogPage';

const AdminPage = lazy(() => import('./pages/AdminPage'));

function AdminFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-bg text-text-muted">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/15 border-t-primary" />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<CatalogPage />} />
          <Route
            path="/admin"
            element={
              <Suspense fallback={<AdminFallback />}>
                <AdminPage />
              </Suspense>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
