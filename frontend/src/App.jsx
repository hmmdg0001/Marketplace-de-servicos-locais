import { Route, Routes } from "react-router-dom";
import HomePage from "./pages/HomePage.jsx";
import ServiceDetailPage from "./pages/ServiceDetailPage.jsx";
import AccountPage from "./pages/AccountPage.jsx";
import OrdersPage from "./pages/OrdersPage.jsx";
import OrderDetailPage from "./pages/OrderDetailPage.jsx";
import MyServicesPage from "./pages/MyServicesPage.jsx";
import ProviderPage from "./pages/ProviderPage.jsx";
import AdminPage from "./pages/AdminPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import Header from "./components/Header.jsx";
import Footer from "./components/Footer.jsx";
import { NotificationProvider } from "./components/NotificationCenter.jsx";

export default function App() {
  return (
    <NotificationProvider>
      <div className="flex min-h-screen flex-col bg-brand-mist font-sans text-brand-ink">
        <Header />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/servico/:id" element={<ServiceDetailPage />} />
          <Route path="/prestador/:uid" element={<ProviderPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/pedidos" element={<OrdersPage />} />
          <Route path="/pedidos/:id" element={<OrderDetailPage />} />
          <Route path="/servicos" element={<MyServicesPage />} />
          <Route path="/conta" element={<AccountPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        <Footer />
      </div>
    </NotificationProvider>
  );
}
