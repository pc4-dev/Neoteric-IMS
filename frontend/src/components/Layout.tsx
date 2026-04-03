import React, { useState } from "react";
import { useAppStore } from "../store";
import {
  LayoutDashboard,
  ShieldAlert,
  BookOpen,
  Users,
  Package,
  ClipboardList,
  ShoppingCart,
  ArrowDownToLine,
  ArrowUpFromLine,
  Undo2,
  Trash2,
  CheckSquare,
  FileText,
  Archive,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { ThemeToggle } from "./ui";
import toast from "react-hot-toast";

export const Layout = ({ children }: { children: React.ReactNode }) => {
  const { user, logout, isAuthenticated } = useAppStore();
  const role = user?.role;
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await logout();
      toast.success("Logged out successfully");
    } catch (error) {
      toast.error("Logout failed");
    }
  };

  const navItems = [
    {
      label: "Inward Form",
      icon: ArrowDownToLine,
      id: "inward-direct",
      roles: ["Super Admin", "Director", "Store Incharge", "Store Incharge Inward"],
    },
    {
      label: "Outward Form",
      icon: ArrowUpFromLine,
      id: "outward-direct",
      roles: ["Super Admin", "Director", "Store Incharge", "Store Incharge Outward"],
    },
    {
      label: "Dashboard",
      icon: LayoutDashboard,
      id: "dashboard",
      roles: [
        "Super Admin",
        "Director",
        "AGM",
        "Project Manager",
        "Store Incharge",
        "Auditor",
      ],
    },
    {
      label: "Super Admin",
      icon: ShieldAlert,
      id: "superadmin",
      roles: ["Super Admin"],
    },
    {
      label: "Catalogue",
      icon: BookOpen,
      id: "catalogue",
      roles: [
        "Super Admin",
        "Director",
        "AGM",
        "Project Manager",
        "Store Incharge",
      ],
    },
    {
      label: "Vendors",
      icon: Users,
      id: "vendors",
      roles: ["Super Admin", "Director", "AGM"],
    },
    {
      label: "Inventory",
      icon: Package,
      id: "inventory",
      roles: [
        "Super Admin",
        "Director",
        "AGM",
        "Project Manager",
        "Store Incharge",
        "Auditor",
      ],
    },
    {
      label: "Material Plan",
      icon: ClipboardList,
      id: "planning",
      roles: ["Super Admin", "Director", "Project Manager"],
    },
    {
      label: "Purchase Orders",
      icon: ShoppingCart,
      id: "pos",
      roles: ["Super Admin", "Director", "AGM", "Project Manager"],
    },
    {
      label: "GRN",
      icon: ArrowDownToLine,
      id: "grn",
      roles: ["Super Admin", "Director", "Store Incharge"],
    },
    {
      label: "Inward",
      icon: ArrowDownToLine,
      id: "inward",
      roles: ["Super Admin", "Director", "Store Incharge"],
    },
    {
      label: "Outward",
      icon: ArrowUpFromLine,
      id: "outward",
      roles: ["Super Admin", "Director", "Store Incharge"],
    },
    {
      label: "Inward Return",
      icon: Undo2,
      id: "inward-returns",
      roles: ["Super Admin", "Director", "Store Incharge"],
    },
    {
      label: "Outward Return",
      icon: Undo2,
      id: "outward-returns",
      roles: ["Super Admin", "Director", "Store Incharge"],
    },
    {
      label: "Write-offs",
      icon: Trash2,
      id: "writeoffs",
      roles: ["Super Admin", "Director"],
    },
    {
      label: "Stock Check",
      icon: CheckSquare,
      id: "stockcheck",
      roles: ["Super Admin", "Director", "Store Incharge", "Auditor"],
    },
    {
      label: "Stock Check Reports",
      icon: FileText,
      id: "stockcheck-reports",
      roles: ["Super Admin", "Director", "Store Incharge", "Auditor"],
    },
    {
      label: "Archive",
      icon: Archive,
      id: "archive",
      roles: ["Super Admin", "Director", "Auditor"],
    },
  ];

  const [hash, setHash] = useState(
    window.location.hash.replace("#", "") || "dashboard",
  );

  React.useEffect(() => {
    const handleHashChange = () => {
      setHash(window.location.hash.replace("#", "") || "dashboard");
    };
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  const visibleNav = navItems.filter((item) => {
    // Public view (unauthenticated)
    if (!isAuthenticated) {
      return item.id === "inward-direct" || item.id === "outward-direct";
    }

    // Authenticated view
    if (role === "Store Incharge") {
      // Store Incharge only sees the direct forms
      return item.id === "inward-direct" || item.id === "outward-direct";
    }

    if (role === "Store Incharge Inward") {
      return item.id === "inward-direct";
    }

    if (role === "Store Incharge Outward") {
      return item.id === "outward-direct";
    }

    // Other roles see what's allowed for them
    return item.roles.includes(role || "");
  });

  const currentPage = navItems.find((item) => item.id === hash)?.label || "Dashboard";

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-gray-950 font-sans text-gray-900 dark:text-gray-100 overflow-hidden transition-colors duration-300">
      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-sm transition-opacity"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div
        className={`fixed inset-y-0 left-0 z-50 lg:relative lg:flex flex-col bg-gray-900 dark:bg-black text-white transition-all duration-300 shrink-0
          ${mobileMenuOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
          ${collapsed ? "lg:w-16" : "lg:w-[230px] w-[260px]"}
        `}
      >
        <div className="h-14 flex items-center px-4 border-b border-white/10 shrink-0">
          <div className="w-8 h-8 bg-primary rounded flex items-center justify-center font-bold text-lg shrink-0">
            N
          </div>
          {(!collapsed || mobileMenuOpen) && (
            <span className="ml-3 font-bold truncate">Garden City</span>
          )}
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="ml-auto lg:hidden p-2 text-gray-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-4 custom-scrollbar">
          {visibleNav.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center px-4 py-3 text-gray-300 hover:bg-white/5 hover:text-white border-l-2 border-transparent hover:border-primary transition-colors"
            >
              <item.icon className="w-5 h-5 shrink-0" />
              {(!collapsed || mobileMenuOpen) && (
                <span className="ml-3 text-[13px] font-medium truncate">
                  {item.label}
                </span>
              )}
            </a>
          ))}
        </div>

        {isAuthenticated && (
          <div className="p-4 border-t border-white/10 shrink-0">
            <button
              onClick={handleLogout}
              className="flex items-center w-full text-gray-400 hover:text-white transition-colors"
            >
              <LogOut className="w-5 h-5 shrink-0" />
              {(!collapsed || mobileMenuOpen) && (
                <span className="ml-3 text-[13px] font-medium">Sign Out</span>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-14 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between px-4 shrink-0 transition-colors duration-300">
          <div className="flex items-center gap-4">
            <button
              onClick={() => {
                if (window.innerWidth < 1024) {
                  setMobileMenuOpen(true);
                } else {
                  setCollapsed(!collapsed);
                }
              }}
              className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-[13px] text-gray-500 dark:text-gray-400 hidden sm:block">
              Garden City /{" "}
              <span className="text-gray-900 dark:text-white font-medium">
                {currentPage}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <ThemeToggle />
            {isAuthenticated ? (
              <div className="flex items-center gap-3">
                <div className="text-right hidden sm:block">
                  <div className="text-[13px] font-bold text-gray-900 dark:text-white">
                    {user?.name}
                  </div>
                  <div className="text-[11px] text-gray-500 dark:text-gray-400">
                    {role}
                  </div>
                </div>
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-sm ${role === "Super Admin" ? "bg-gradient-to-br from-purple-600 to-purple-800" : "bg-primary"}`}
                >
                  {user?.name?.charAt(0)}
                </div>
              </div>
            ) : (
              <a href="#login" className="text-[13px] font-medium text-primary hover:underline">
                Sign In
              </a>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 bg-gray-50 dark:bg-gray-950 transition-colors duration-300">
          {children}
        </main>
      </div>
    </div>
  );
};
