import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import Layout from "./components/Layout";
import { AuthProvider, useAuth } from "./context/AuthContext";
import BatchesPage from "./pages/BatchesPage";
import HotOffersPage from "./pages/HotOffersPage";
import LoginPage from "./pages/LoginPage";
import NewSupplyPage from "./pages/NewSupplyPage";
import OrdersPage from "./pages/OrdersPage";
import StockPage from "./pages/StockPage";
import StopListPage from "./pages/StopListPage";

function RequireAuth() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return <Outlet />;
}

function RequireAdmin() {
  const { isAdmin } = useAuth();
  if (!isAdmin) {
    return <Navigate to="/orders" replace />;
  }
  return <Outlet />;
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route element={<RequireAuth />}>
          <Route element={<Layout />}>
            <Route index element={<Navigate to="/orders" replace />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/offers" element={<HotOffersPage />} />

            <Route element={<RequireAdmin />}>
              <Route path="/supply" element={<NewSupplyPage />} />
              <Route path="/stock" element={<StockPage />} />
              <Route path="/batches" element={<BatchesPage />} />
              <Route path="/stoplist" element={<StopListPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/orders" replace />} />
          </Route>
        </Route>
      </Routes>
    </AuthProvider>
  );
}
