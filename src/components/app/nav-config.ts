import {
  LayoutDashboard,
  Monitor,
  Package,
  ArrowRightLeft,
  FileText,
  Users,
  DollarSign,
  TrendingDown,
  ShoppingBag,
  AlertTriangle,
  ClipboardList,
  RotateCcw,
  Banknote,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Visible to owner + manager (operational admin). */
  admin?: boolean;
  /** Visible to universal admins (owner) only. */
  owner?: boolean;
  badge?: "alerts";
}

export interface NavSection {
  section: string;
  items: NavItem[];
}

export const NAV: NavSection[] = [
  {
    section: "",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, admin: true },
      { href: "/pos", label: "POS Billing", icon: Monitor },
      { href: "/inventory", label: "Inventory", icon: Package },
      { href: "/transfers", label: "Stock Transfer", icon: ArrowRightLeft },
    ],
  },
  {
    section: "Finance",
    items: [
      { href: "/reports", label: "Sales Reports", icon: FileText },
      { href: "/customers", label: "Customers", icon: Users },
      { href: "/financials", label: "Financials", icon: DollarSign },
      { href: "/expenses", label: "Expenses", icon: TrendingDown },
    ],
  },
  {
    section: "Operations",
    items: [
      { href: "/purchase-orders", label: "Purchase Orders", icon: ShoppingBag, admin: true },
      { href: "/products", label: "Products & Pricing", icon: Package },
      { href: "/alerts", label: "Stock Alerts", icon: AlertTriangle, admin: true, badge: "alerts" },
      { href: "/returns", label: "Returns", icon: RotateCcw },
    ],
  },
  {
    section: "Admin",
    items: [
      { href: "/admin/financials", label: "Admin Financials", icon: Banknote, admin: true },
      { href: "/audit", label: "Audit Log", icon: ClipboardList, admin: true },
      { href: "/users", label: "Stores & Staff", icon: Users, owner: true },
      { href: "/edit-requests", label: "Edit Requests", icon: FileText, owner: true },
    ],
  },
];
