import React, { useEffect, useState } from "react";
import { AppProvider, useAppStore } from "./store";
import { Layout } from "./components/Layout";
import { Toaster } from "react-hot-toast";
import { Login } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";
import { Inventory } from "./pages/Inventory";
import { PurchaseOrders } from "./pages/PurchaseOrders";
import { MaterialPlanning } from "./pages/MaterialPlanning";
import { GRNPage } from "./pages/GRN";
import { Vendors } from "./pages/Vendors";
import { Catalogue } from "./pages/Catalogue";
import { SuperAdmin } from "./pages/SuperAdmin";
import { OutwardPage } from "./pages/Outward";
import { InwardReturns } from "./pages/InwardReturns";
import { OutwardReturns } from "./pages/OutwardReturns";
import { WriteOffPage } from "./pages/WriteOff";
import { StockCheck } from "./pages/StockCheck";
import { StockCheckReports } from "./pages/StockCheckReports";
import { Archive } from "./pages/Archive";
import { InwardPage } from "./pages/Inward";
import { InwardForm } from "./pages/InwardForm";
import { OutwardForm } from "./pages/OutwardForm";

const AppContent = () => {
  const { isAuthenticated, role } = useAppStore();
  const [hash, setHash] = useState(
    window.location.hash.replace("#", "") || "dashboard",
  );

  useEffect(() => {
    const handleHashChange = () => {
      setHash(window.location.hash.replace("#", "") || "dashboard");
    };
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  if (!isAuthenticated && hash !== "inward-direct" && hash !== "outward-direct") {
    return <Login />;
  }

  const renderPage = () => {
    // Restrict Store Incharge to only direct forms
    if (isAuthenticated && role === "Store Incharge" && hash !== "inward-direct" && hash !== "outward-direct") {
      return <InwardForm />;
    }

    if (isAuthenticated && role === "Store Incharge Inward" && hash !== "inward-direct") {
      return <InwardForm />;
    }

    if (isAuthenticated && role === "Store Incharge Outward" && hash !== "outward-direct") {
      return <OutwardForm />;
    }

    switch (hash) {
      case "dashboard":
        if (role === "Store Incharge") return <InwardForm />;
        if (role === "Store Incharge Inward") return <InwardForm />;
        if (role === "Store Incharge Outward") return <OutwardForm />;
        return <Dashboard />;
      case "superadmin":
        return role === "Super Admin" ? <SuperAdmin /> : <Dashboard />;
      case "catalogue":
        return <Catalogue />;
      case "vendors":
        return <Vendors />;
      case "inventory":
        return <Inventory />;
      case "planning":
        return <MaterialPlanning />;
      case "pos":
        return <PurchaseOrders />;
      case "grn":
        return <GRNPage />;
      case "inward":
        return <InwardPage />;
      case "inward-direct":
        return <InwardForm />;
      case "inward-form":
        return <InwardPage autoOpenForm />;
      case "outward":
        return <OutwardPage />;
      case "outward-direct":
        return <OutwardForm />;
      case "outward-form":
        return <OutwardPage autoOpenForm />;
      case "inward-returns":
        return <InwardReturns />;
      case "outward-returns":
        return <OutwardReturns />;
      case "writeoffs":
        return <WriteOffPage />;
      case "stockcheck":
        return <StockCheck />;
      case "stockcheck-reports":
        return <StockCheckReports />;
      case "archive":
        return <Archive />;
      case "login":
        return <Login />;
      default:
        if (!isAuthenticated) return <InwardForm />;
        if (role === "Store Incharge") return <InwardForm />;
        if (role === "Store Incharge Inward") return <InwardForm />;
        if (role === "Store Incharge Outward") return <OutwardForm />;
        return <Dashboard />;
    }
  };

  return <Layout>{renderPage()}</Layout>;
};

export default function App() {
  return (
    <AppProvider>
      <Toaster position="top-right" />
      <AppContent />
    </AppProvider>
  );
}
