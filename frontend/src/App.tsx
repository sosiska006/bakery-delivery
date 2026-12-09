import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import BatchesPage from "./pages/BatchesPage";
import NewSupplyPage from "./pages/NewSupplyPage";
import StockPage from "./pages/StockPage";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to="/stock" replace />} />
        <Route path="/supply" element={<NewSupplyPage />} />
        <Route path="/stock" element={<StockPage />} />
        <Route path="/batches" element={<BatchesPage />} />
        <Route path="*" element={<Navigate to="/stock" replace />} />
      </Route>
    </Routes>
  );
}
