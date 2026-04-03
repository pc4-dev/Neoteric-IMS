import React, { createContext, useContext, useState, ReactNode, useEffect, useCallback } from "react";
import {
  InventoryItem,
  Vendor,
  PurchaseOrder,
  CatalogueEntry,
  MaterialPlan,
  GRN,
  Inward,
  Outward,
  InwardReturn,
  OutwardReturn,
  WriteOff,
  StockCheckReport,
  Role,
} from "./types";
import { SEED_INVENTORY, SEED_VENDORS, SEED_POS, SEED_CATALOGUE } from "./data";
import { api } from "./services/api";

interface PaginationInfo {
  total: number;
  page: number;
  limit: number;
  pages: number;
}

interface AppState {
  user: any | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  role: Role | null;
  setRole: (role: Role | null) => void;
  inventory: InventoryItem[];
  setInventory: React.Dispatch<React.SetStateAction<InventoryItem[]>>;
  inventoryPagination: PaginationInfo | null;
  catalogue: CatalogueEntry[];
  cataloguePagination: PaginationInfo | null;
  vendors: Vendor[];
  vendorsPagination: PaginationInfo | null;
  pos: PurchaseOrder[];
  posPagination: PaginationInfo | null;
  plans: MaterialPlan[];
  plansPagination: PaginationInfo | null;
  grns: GRN[];
  grnsPagination: PaginationInfo | null;
  inwards: Inward[];
  inwardsPagination: PaginationInfo | null;
  outwards: Outward[];
  outwardsPagination: PaginationInfo | null;
  inwardReturns: InwardReturn[];
  inwardReturnsPagination: PaginationInfo | null;
  outwardReturns: OutwardReturn[];
  outwardReturnsPagination: PaginationInfo | null;
  writeOffs: WriteOff[];
  writeOffsPagination: PaginationInfo | null;
  stockCheckReports: StockCheckReport[];
  stockCheckReportsPagination: PaginationInfo | null;
  settings: {
    poThreshold: number;
    minQuotesLow: number;
    minQuotesHigh: number;
  };
  setSettings: React.Dispatch<
    React.SetStateAction<{
      poThreshold: number;
      minQuotesLow: number;
      minQuotesHigh: number;
    }>
  >;
  loading: boolean;
  actionLoading: boolean;
  setActionLoading: React.Dispatch<React.SetStateAction<boolean>>;
  refreshData: () => Promise<void>;
  fetchResource: (resource: string, page?: number, limit?: number, silent?: boolean) => Promise<void>;
  updateInventory: (sku: string, data: Partial<InventoryItem>) => Promise<void>;
  addInventory: (data: InventoryItem) => Promise<void>;
  deleteInventory: (sku: string) => Promise<void>;
  updateCatalogue: (sku: string, data: Partial<CatalogueEntry>) => Promise<void>;
  addCatalogue: (data: CatalogueEntry) => Promise<void>;
  deleteCatalogue: (sku: string) => Promise<void>;
  updateVendor: (id: string, data: Partial<Vendor>) => Promise<void>;
  addVendor: (data: Vendor) => Promise<void>;
  deleteVendor: (id: string) => Promise<void>;
  updatePO: (id: string, data: Partial<PurchaseOrder>) => Promise<void>;
  addPO: (data: PurchaseOrder) => Promise<void>;
  deletePO: (id: string) => Promise<void>;
  updatePlan: (id: string, data: Partial<MaterialPlan>) => Promise<void>;
  addPlan: (data: MaterialPlan) => Promise<void>;
  deletePlan: (id: string) => Promise<void>;
  updateGRN: (id: string, data: Partial<GRN>) => Promise<void>;
  addGRN: (data: GRN) => Promise<void>;
  deleteGRN: (id: string) => Promise<void>;
  addInward: (data: Inward) => Promise<void>;
  deleteInward: (id: string) => Promise<void>;
  updateOutward: (id: string, data: Partial<Outward>) => Promise<void>;
  addOutward: (data: Outward) => Promise<void>;
  deleteOutward: (id: string) => Promise<void>;
  addInwardReturn: (data: InwardReturn) => Promise<void>;
  updateInwardReturn: (id: string, data: Partial<InwardReturn>) => Promise<void>;
  deleteInwardReturn: (id: string) => Promise<void>;
  addOutwardReturn: (data: OutwardReturn) => Promise<void>;
  updateOutwardReturn: (id: string, data: Partial<OutwardReturn>) => Promise<void>;
  deleteOutwardReturn: (id: string) => Promise<void>;
  updateWriteOff: (id: string, data: Partial<WriteOff>) => Promise<void>;
  addWriteOff: (data: WriteOff) => Promise<void>;
  deleteWriteOff: (id: string) => Promise<void>;
  submitStockCheck: (report: Partial<StockCheckReport>) => Promise<void>;
  uploadImage: (file: File) => Promise<{ url: string }>;
  stats: {
    totalSKUs: number;
    inStock: number;
    reusable: number;
    pendingPOs: number;
    lowStockCount: number;
    pendingWriteOffs: number;
    outOfStock: number;
    categoriesCount: number;
  };
  fetchStats: () => Promise<void>;
}

const AppContext = createContext<AppState | undefined>(undefined);

export const AppProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<any | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(
    (localStorage.getItem('theme') as 'light' | 'dark') || 'light'
  );
  const [role, setRole] = useState<Role | null>(null);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [inventoryPagination, setInventoryPagination] = useState<PaginationInfo | null>(null);
  const [catalogue, setCatalogue] = useState<CatalogueEntry[]>([]);
  const [cataloguePagination, setCataloguePagination] = useState<PaginationInfo | null>(null);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [vendorsPagination, setVendorsPagination] = useState<PaginationInfo | null>(null);
  const [pos, setPos] = useState<PurchaseOrder[]>([]);
  const [posPagination, setPosPagination] = useState<PaginationInfo | null>(null);
  const [plans, setPlans] = useState<MaterialPlan[]>([]);
  const [plansPagination, setPlansPagination] = useState<PaginationInfo | null>(null);
  const [grns, setGrns] = useState<GRN[]>([]);
  const [grnsPagination, setGrnsPagination] = useState<PaginationInfo | null>(null);
  const [inwards, setInwards] = useState<Inward[]>([]);
  const [inwardsPagination, setInwardsPagination] = useState<PaginationInfo | null>(null);
  const [outwards, setOutwards] = useState<Outward[]>([]);
  const [outwardsPagination, setOutwardsPagination] = useState<PaginationInfo | null>(null);
  const [inwardReturns, setInwardReturns] = useState<InwardReturn[]>([]);
  const [inwardReturnsPagination, setInwardReturnsPagination] = useState<PaginationInfo | null>(null);
  const [outwardReturns, setOutwardReturns] = useState<OutwardReturn[]>([]);
  const [outwardReturnsPagination, setOutwardReturnsPagination] = useState<PaginationInfo | null>(null);
  const [writeOffs, setWriteOffs] = useState<WriteOff[]>([]);
  const [writeOffsPagination, setWriteOffsPagination] = useState<PaginationInfo | null>(null);
  const [stockCheckReports, setStockCheckReports] = useState<StockCheckReport[]>([]);
  const [stockCheckReportsPagination, setStockCheckReportsPagination] = useState<PaginationInfo | null>(null);
  const [stats, setStats] = useState({
    totalSKUs: 0,
    inStock: 0,
    reusable: 0,
    pendingPOs: 0,
    lowStockCount: 0,
    pendingWriteOffs: 0,
    outOfStock: 0,
    categoriesCount: 0,
  });
  const [settings, setSettings] = useState({
    poThreshold: 25000,
    minQuotesLow: 2,
    minQuotesHigh: 3,
  });
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    localStorage.setItem('theme', newTheme);
    document.documentElement.classList.toggle('dark', newTheme === 'dark');
  };

  const login = async (email: string, password: string) => {
    try {
      console.log(`Attempting login for: ${email}`);
      const userData = await api.post('auth/login', { email, password });
      console.log(`Login successful for: ${email}`, userData);
      setUser(userData);
      setRole(userData.role);
      setIsAuthenticated(true);
      await refreshData();
      return true;
    } catch (error) {
      console.error("Login failed:", error);
      return false;
    }
  };

  const logout = async () => {
    await api.post('auth/logout', {});
    setUser(null);
    setRole(null);
    setIsAuthenticated(false);
  };

  const checkAuth = async () => {
    try {
      const res = await api.get('auth/me');
      if (res.success) {
        setUser(res.data);
        setRole(res.data.role);
        setIsAuthenticated(true);
        await refreshData();
      }
    } catch (error) {
      setUser(null);
      setRole(null);
      setIsAuthenticated(false);
    }
  };

  const fetchResource = useCallback(async (resource: string, page = 1, limit = 50, silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.get(resource, { page, limit });
      if (res.success) {
        switch (resource) {
          case 'inventory':
            setInventory(res.data);
            setInventoryPagination(res.pagination);
            break;
          case 'catalogue':
            setCatalogue(res.data);
            setCataloguePagination(res.pagination);
            break;
          case 'vendors':
            setVendors(res.data);
            setVendorsPagination(res.pagination);
            break;
          case 'pos':
            setPos(res.data);
            setPosPagination(res.pagination);
            break;
          case 'planning':
            setPlans(res.data);
            setPlansPagination(res.pagination);
            break;
          case 'grn':
            setGrns(res.data);
            setGrnsPagination(res.pagination);
            break;
          case 'inward':
            setInwards(res.data);
            setInwardsPagination(res.pagination);
            break;
          case 'outward':
            setOutwards(res.data);
            setOutwardsPagination(res.pagination);
            break;
          case 'inward-returns':
            setInwardReturns(res.data);
            setInwardReturnsPagination(res.pagination);
            break;
          case 'outward-returns':
            setOutwardReturns(res.data);
            setOutwardReturnsPagination(res.pagination);
            break;
          case 'writeoffs':
            setWriteOffs(res.data);
            setWriteOffsPagination(res.pagination);
            break;
          case 'stock-check-reports':
            setStockCheckReports(res.data);
            setStockCheckReportsPagination(res.pagination);
            break;
        }
      }
    } catch (error) {
      console.error(`Failed to fetch ${resource}:`, error);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  const fetchStats = useCallback(async () => {
    try {
      const res = await api.get('stats');
      if (res.success) {
        setStats(res.data);
      }
    } catch (error) {
      console.error('Failed to fetch stats:', error);
    }
  }, []);

  const refreshData = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([
        fetchResource('inventory', 1, 50, true),
        fetchResource('catalogue', 1, 50, true),
        fetchResource('vendors', 1, 50, true),
        fetchResource('pos', 1, 50, true),
        fetchResource('planning', 1, 50, true),
        fetchResource('grn', 1, 50, true),
        fetchResource('inward', 1, 50, true),
        fetchResource('outward', 1, 50, true),
        fetchResource('inward-returns', 1, 50, true),
        fetchResource('outward-returns', 1, 50, true),
        fetchResource('writeoffs', 1, 50, true),
        fetchResource('stock-check-reports', 1, 50, true),
        fetchStats(),
      ]);

      // If database is empty, seed it
      // Note: We use a functional update or check the current state carefully
      // But since this is inside useCallback, we should be careful about stale closures if we use inventory.length
    } catch (error) {
      console.error("Failed to refresh data:", error);
    } finally {
      setLoading(false);
    }
  }, [fetchResource, fetchStats]);

  const updateInventory = async (sku: string, data: Partial<InventoryItem>) => {
    setActionLoading(true);
    try {
      const updated = await api.put('inventory', sku, data);
      setInventory(prev => prev.map(item => item.sku === sku ? { ...item, ...updated } : item));
    } finally {
      setActionLoading(false);
    }
  };

  const addInventory = async (data: InventoryItem) => {
    setActionLoading(true);
    try {
      await api.post('inventory', data);
      await fetchResource('inventory');
    } finally {
      setActionLoading(false);
    }
  };

  const deleteInventory = async (sku: string) => {
    setActionLoading(true);
    try {
      await api.delete('inventory', sku);
      await fetchResource('inventory');
    } finally {
      setActionLoading(false);
    }
  };

  const updateCatalogue = async (sku: string, data: Partial<CatalogueEntry>) => {
    setActionLoading(true);
    try {
      const updated = await api.put('catalogue', sku, data);
      setCatalogue(prev => prev.map(item => item.sku === sku ? { ...item, ...updated } : item));
    } finally {
      setActionLoading(false);
    }
  };

  const addCatalogue = async (data: CatalogueEntry) => {
    setActionLoading(true);
    try {
      await api.post('catalogue', data);
      await fetchResource('catalogue');
    } finally {
      setActionLoading(false);
    }
  };

  const deleteCatalogue = async (sku: string) => {
    setActionLoading(true);
    try {
      await api.delete('catalogue', sku);
      await fetchResource('catalogue');
    } finally {
      setActionLoading(false);
    }
  };

  const updateVendor = async (id: string, data: Partial<Vendor>) => {
    setActionLoading(true);
    try {
      const updated = await api.put('vendors', id, data);
      setVendors(prev => prev.map(item => item.id === id ? { ...item, ...updated } : item));
    } finally {
      setActionLoading(false);
    }
  };

  const addVendor = async (data: Vendor) => {
    setActionLoading(true);
    try {
      await api.post('vendors', data);
      await fetchResource('vendors');
    } finally {
      setActionLoading(false);
    }
  };

  const deleteVendor = async (id: string) => {
    setActionLoading(true);
    try {
      await api.delete('vendors', id);
      await fetchResource('vendors');
    } finally {
      setActionLoading(false);
    }
  };

  const updatePO = async (id: string, data: Partial<PurchaseOrder>) => {
    setActionLoading(true);
    try {
      const updated = await api.put('pos', id, data);
      setPos(prev => prev.map(item => item.id === id ? { ...item, ...updated } : item));
    } finally {
      setActionLoading(false);
    }
  };

  const addPO = async (data: PurchaseOrder) => {
    setActionLoading(true);
    try {
      await api.post('pos', data);
      await fetchResource('pos');
    } finally {
      setActionLoading(false);
    }
  };

  const deletePO = async (id: string) => {
    setActionLoading(true);
    try {
      await api.delete('pos', id);
      await fetchResource('pos');
    } finally {
      setActionLoading(false);
    }
  };

  const updatePlan = async (id: string, data: Partial<MaterialPlan>) => {
    setActionLoading(true);
    try {
      const updated = await api.put('planning', id, data);
      setPlans(prev => prev.map(item => item.id === id ? { ...item, ...updated } : item));
    } finally {
      setActionLoading(false);
    }
  };

  const addPlan = async (data: MaterialPlan) => {
    setActionLoading(true);
    try {
      await api.post('planning', data);
      await fetchResource('planning');
    } finally {
      setActionLoading(false);
    }
  };

  const deletePlan = async (id: string) => {
    setActionLoading(true);
    try {
      await api.delete('planning', id);
      await fetchResource('planning');
    } finally {
      setActionLoading(false);
    }
  };

  const updateGRN = async (id: string, data: Partial<GRN>) => {
    setActionLoading(true);
    try {
      const updated = await api.put('grn', id, data);
      setGrns(prev => prev.map(item => item.id === id ? { ...item, ...updated } : item));
    } finally {
      setActionLoading(false);
    }
  };

  const addGRN = async (data: GRN) => {
    setActionLoading(true);
    try {
      await api.post('grn', data);
      await fetchResource('grn');
    } finally {
      setActionLoading(false);
    }
  };

  const deleteGRN = async (id: string) => {
    setActionLoading(true);
    try {
      await api.delete('grn', id);
      await fetchResource('grn');
    } finally {
      setActionLoading(false);
    }
  };

  const addInward = async (data: Inward) => {
    setActionLoading(true);
    try {
      await api.post('inward', data);
      await fetchResource('inward');
    } finally {
      setActionLoading(false);
    }
  };

  const deleteInward = async (id: string) => {
    setActionLoading(true);
    try {
      await api.delete('inward', id);
      await fetchResource('inward');
    } finally {
      setActionLoading(false);
    }
  };

  const updateOutward = async (id: string, data: Partial<Outward>) => {
    setActionLoading(true);
    try {
      const updated = await api.put('outward', id, data);
      setOutwards(prev => prev.map(item => item.id === id ? { ...item, ...updated } : item));
    } finally {
      setActionLoading(false);
    }
  };

  const addOutward = async (data: Outward) => {
    setActionLoading(true);
    try {
      await api.post('outward', data);
      await fetchResource('outward');
    } finally {
      setActionLoading(false);
    }
  };

  const deleteOutward = async (id: string) => {
    setActionLoading(true);
    try {
      await api.delete('outward', id);
      await fetchResource('outward');
    } finally {
      setActionLoading(false);
    }
  };

  const addInwardReturn = async (data: InwardReturn) => {
    setActionLoading(true);
    try {
      await api.post('inward-returns', data);
      await fetchResource('inward-returns');
    } finally {
      setActionLoading(false);
    }
  };

  const updateInwardReturn = async (id: string, data: Partial<InwardReturn>) => {
    setActionLoading(true);
    try {
      const updated = await api.put('inward-returns', id, data);
      setInwardReturns(prev => prev.map(item => item.id === id ? { ...item, ...updated } : item));
    } finally {
      setActionLoading(false);
    }
  };

  const deleteInwardReturn = async (id: string) => {
    setActionLoading(true);
    try {
      await api.delete('inward-returns', id);
      await fetchResource('inward-returns');
    } finally {
      setActionLoading(false);
    }
  };

  const addOutwardReturn = async (data: OutwardReturn) => {
    setActionLoading(true);
    try {
      await api.post('outward-returns', data);
      await fetchResource('outward-returns');
    } finally {
      setActionLoading(false);
    }
  };

  const updateOutwardReturn = async (id: string, data: Partial<OutwardReturn>) => {
    setActionLoading(true);
    try {
      const updated = await api.put('outward-returns', id, data);
      setOutwardReturns(prev => prev.map(item => item.id === id ? { ...item, ...updated } : item));
    } finally {
      setActionLoading(false);
    }
  };

  const deleteOutwardReturn = async (id: string) => {
    setActionLoading(true);
    try {
      await api.delete('outward-returns', id);
      await fetchResource('outward-returns');
    } finally {
      setActionLoading(false);
    }
  };

  const updateWriteOff = async (id: string, data: Partial<WriteOff>) => {
    setActionLoading(true);
    try {
      const updated = await api.put('writeoffs', id, data);
      setWriteOffs(prev => prev.map(item => item.id === id ? { ...item, ...updated } : item));
    } finally {
      setActionLoading(false);
    }
  };

  const addWriteOff = async (data: WriteOff) => {
    setActionLoading(true);
    try {
      await api.post('writeoffs', data);
      await fetchResource('writeoffs');
    } finally {
      setActionLoading(false);
    }
  };

  const deleteWriteOff = async (id: string) => {
    setActionLoading(true);
    try {
      await api.delete('writeoffs', id);
      await fetchResource('writeoffs');
    } finally {
      setActionLoading(false);
    }
  };

  const submitStockCheck = async (report: Partial<StockCheckReport>) => {
    setActionLoading(true);
    try {
      await api.post('stock-check', { report });
      await Promise.all([
        fetchResource('inventory'),
        fetchResource('stock-check-reports')
      ]);
    } finally {
      setActionLoading(false);
    }
  };

  const uploadImage = async (file: File) => {
    return await api.upload(file);
  };

  useEffect(() => {
    checkAuth();
    document.documentElement.classList.toggle('dark', theme === 'dark');

    // Set up WebSocket for real-time updates
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}`;
    const socket = new WebSocket(wsUrl);

    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'DATA_UPDATED') {
          console.log('Data updated remotely, refreshing...', data.path);
          if (data.path === 'all') {
            refreshData();
          } else {
            // Use silent=true for WebSocket updates to prevent flickering
            fetchResource(data.path, 1, 50, true);
          }
        }
      } catch (err) {
        console.error('Failed to parse WebSocket message:', err);
      }
    };

    socket.onclose = () => {
      console.log('WebSocket connection closed. Reconnecting in 5s...');
    };

    return () => {
      socket.close();
    };
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        isAuthenticated,
        login,
        logout,
        checkAuth,
        theme,
        toggleTheme,
        role,
        setRole,
        inventory,
        setInventory,
        inventoryPagination,
        catalogue,
        cataloguePagination,
        vendors,
        vendorsPagination,
        pos,
        posPagination,
        plans,
        plansPagination,
        grns,
        grnsPagination,
        inwards,
        inwardsPagination,
        outwards,
        outwardsPagination,
        inwardReturns,
        inwardReturnsPagination,
        outwardReturns,
        outwardReturnsPagination,
        writeOffs,
        writeOffsPagination,
        stockCheckReports,
        stockCheckReportsPagination,
        settings,
        setSettings,
        loading,
        actionLoading,
        setActionLoading,
        refreshData,
        fetchResource,
        updateInventory,
        addInventory,
        deleteInventory,
        updateCatalogue,
        addCatalogue,
        deleteCatalogue,
        updateVendor,
        addVendor,
        deleteVendor,
        updatePO,
        addPO,
        deletePO,
        updatePlan,
        addPlan,
        deletePlan,
        updateGRN,
        addGRN,
        deleteGRN,
        addInward,
        deleteInward,
        updateOutward,
        addOutward,
        deleteOutward,
        addInwardReturn,
        updateInwardReturn,
        deleteInwardReturn,
        addOutwardReturn,
        updateOutwardReturn,
        deleteOutwardReturn,
        updateWriteOff,
        addWriteOff,
        deleteWriteOff,
        submitStockCheck,
        uploadImage,
        stats,
        fetchStats,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useAppStore = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error("useAppStore must be used within AppProvider");
  return context;
};
