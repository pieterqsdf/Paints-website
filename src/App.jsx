import { Routes, Route, Navigate } from 'react-router-dom';
import { StoreProvider } from './lib/store';
import { AuthProvider } from './lib/auth';

import PublicLayout from './components/PublicLayout';
import ProtectedAdmin from './components/ProtectedAdmin';

import PublicHome from './pages/PublicHome';
import StandardPackage from './pages/StandardPackage';
import CustomPackage from './pages/CustomPackage';
import EventRequest from './pages/EventRequest';
import ProductsCatalog from './pages/ProductsCatalog';
import ProductDetail from './pages/ProductDetail';

import AdminLogin from './pages/admin/AdminLogin';
import AdminLayout from './pages/admin/AdminLayout';
import Dashboard from './pages/admin/Dashboard';
import Items from './pages/admin/Items';
import Products from './pages/admin/Products';
import Packages from './pages/admin/Packages';
import Rules from './pages/admin/Rules';
import IntelligenceSettings from './pages/admin/IntelligenceSettings';

export default function App() {
  return (
    <AuthProvider>
      <StoreProvider>
        <Routes>
          {/* Publieke website */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<PublicHome />} />
            <Route path="/producten" element={<ProductsCatalog />} />
            <Route path="/producten/:id" element={<ProductDetail />} />
            <Route path="/standaard" element={<StandardPackage />} />
            <Route path="/zelf-samenstellen" element={<CustomPackage />} />
            <Route path="/evenement" element={<EventRequest />} />
          </Route>

          {/* Admin login */}
          <Route path="/admin/login" element={<AdminLogin />} />

          {/* Beveiligde backoffice */}
          <Route
            path="/admin"
            element={
              <ProtectedAdmin>
                <AdminLayout />
              </ProtectedAdmin>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="items" element={<Items />} />
            <Route path="products" element={<Products />} />
            <Route path="packages" element={<Packages />} />
            <Route path="intelligence" element={<IntelligenceSettings />} />
            <Route path="rules" element={<Rules />} />
          </Route>

          {/* Onbekende URL terug naar homepage */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </StoreProvider>
    </AuthProvider>
  );
}
