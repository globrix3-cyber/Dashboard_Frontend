import { ROLES } from "./constants";

// Layout
import DashboardLayout from "./layouts/DashboardLayout";

// Pages
import LandingPage       from "./pages/LandingPage";
import ProductsPage      from "./pages/ProductsPage";
import ProductDetailPage from "./pages/ProductDetailPage";
import EditProfile       from "./pages/EditProfile";

import BuyerDashboard    from "./pages/BuyerDashboard";
import SupplierDashboard from "./pages/SupplierDashboard";

import BuyerRFQsPage     from "./pages/BuyerRFQsPage";
import BuyerRFQDetail    from "./pages/BuyerRFQDetail";
import BuyerOrdersPage   from "./pages/BuyerOrdersPage";
import BuyerCartPage     from "./pages/BuyerCartPage";
import BuyerWishlistPage from "./pages/BuyerWishlistPage";
import CreateRFQForm     from "./pages/CreateRFQForm";
import ContractsListPage from "./pages/ContractsListPage";
import ContractPage      from "./pages/ContractPage";

import SupplierPages     from "./pages/SupplierPages";
import SupplierCatalog   from "./pages/SupplierCatalog";
import ListProduct       from "./pages/ListProduct";

import AdminDashboard    from "./pages/AdminDashboard";
import AdminPages        from "./pages/AdminPages";
import MessagesPage      from "./pages/MessagesPage";
import CategoriesPage   from "./pages/CategoriesPage";

import { Navigate } from 'react-router-dom';
import AboutPage        from './pages/site/AboutPage';
import ContactPage      from './pages/site/ContactPage';
import BlogPage         from './pages/site/BlogPage';
import PoliciesPage     from './pages/site/PoliciesPage';


const {
  AdminUsersPage,
  AdminCompaniesPage,
  AdminVerificationsPage,
  AdminReportsPage,
  AdminEnquiriesPage,
} = AdminPages || {};

const {
  SupplierRFQsPage,
  SupplierRFQDetail,
  SupplierQuotesPage,
  SupplierOrdersPage,
} = SupplierPages || {};

// Wrap a page component in the dashboard layout
const withLayout = (Component) => (
  <DashboardLayout>
    <Component />
  </DashboardLayout>
);

export const routeConfig = [
  // ── Public ────────────────────────────────────────────────────────────────
  { path: "/",          element: <LandingPage />, public: true },

  // ── Shared ────────────────────────────────────────────────────────────────
  {
    path:    "/products",
    element: withLayout(ProductsPage),
    roles:   [ROLES.BUYER, ROLES.SUPPLIER],
  },
  {
    path:    "/products/:id",
    element: withLayout(ProductDetailPage),
    roles:   [ROLES.BUYER, ROLES.SUPPLIER],
  },
  {
    path:    "/edit-profile",
    element: withLayout(EditProfile),
    roles:   [ROLES.BUYER, ROLES.SUPPLIER],
  },

  // ── Buyer ─────────────────────────────────────────────────────────────────
  {
    path:    "/buyer-dashboard",
    // Full-bleed so the home banner runs edge to edge (client Canva p27); the page pads its own content.
    element: <DashboardLayout fullBleed><BuyerDashboard /></DashboardLayout>,
    roles:   [ROLES.BUYER],
  },
  {
    path:    "/buyer-dashboard/rfqs",
    element: withLayout(BuyerRFQsPage),
    roles:   [ROLES.BUYER],
  },
  {
    path:    "/buyer-dashboard/rfqs/new",
    element: withLayout(CreateRFQForm),
    roles:   [ROLES.BUYER],
  },
  {
    path:    "/buyer-dashboard/rfqs/:id",
    element: withLayout(BuyerRFQDetail),
    roles:   [ROLES.BUYER],
  },
  {
    path:    "/buyer-dashboard/orders",
    element: withLayout(BuyerOrdersPage),
    roles:   [ROLES.BUYER],
  },
  {
    path:    "/buyer-dashboard/cart",
    element: withLayout(BuyerCartPage),
    roles:   [ROLES.BUYER],
  },
  {
    path:    "/buyer-dashboard/wishlist",
    element: withLayout(BuyerWishlistPage),
    roles:   [ROLES.BUYER],
  },
  {
    path:    "/buyer-dashboard/contracts",
    element: withLayout(ContractsListPage),
    roles:   [ROLES.BUYER],
  },
  {
    path:    "/buyer-dashboard/contracts/:id",
    element: withLayout(ContractPage),
    roles:   [ROLES.BUYER],
  },

  // ── Supplier ──────────────────────────────────────────────────────────────
  {
    path:    "/supplier-dashboard",
    element: withLayout(SupplierDashboard),
    roles:   [ROLES.SUPPLIER],
  },
  {
    path:    "/supplier-dashboard/rfqs",
    element: withLayout(SupplierRFQsPage),
    roles:   [ROLES.SUPPLIER],
  },
  {
    path:    "/supplier-dashboard/rfqs/:id",
    element: withLayout(SupplierRFQDetail),
    roles:   [ROLES.SUPPLIER],
  },
  {
    path:    "/supplier-dashboard/quotes",
    element: withLayout(SupplierQuotesPage),
    roles:   [ROLES.SUPPLIER],
  },
  {
    path:    "/supplier-dashboard/orders",
    element: withLayout(SupplierOrdersPage),
    roles:   [ROLES.SUPPLIER],
  },
  {
    path:    "/supplier-dashboard/contracts",
    element: withLayout(ContractsListPage),
    roles:   [ROLES.SUPPLIER],
  },
  {
    path:    "/supplier-dashboard/contracts/:id",
    element: withLayout(ContractPage),
    roles:   [ROLES.SUPPLIER],
  },
  {
    path:    "/supplier-dashboard/catalog",
    element: withLayout(SupplierCatalog),
    roles:   [ROLES.SUPPLIER],
  },
  {
    path:    "/supplier-dashboard/catalog/new",
    element: withLayout(ListProduct),
    roles:   [ROLES.SUPPLIER],
  },
  {
    path:    "/supplier-dashboard/catalog/:id/edit",
    element: withLayout(ListProduct),
    roles:   [ROLES.SUPPLIER],
  },

  // ── Categories ────────────────────────────────────────────────────────────
  {
    path:    "/categories",
    element: withLayout(CategoriesPage),
    roles:   [ROLES.BUYER, ROLES.SUPPLIER, ROLES.ADMIN],
  },

  // ── Public pages (no auth) ────────────────────────────────────────────────
  // Old pages with unverified figures (supplier counts, countries, job openings) — send visitors to the client's real pages.
  { path: '/our-story',    element: <Navigate to="/about" replace />,   public: true },
  { path: '/about',        element: <AboutPage />,       public: true },
  { path: '/blog',         element: <BlogPage />,        public: true },
  { path: '/careers',      element: <Navigate to="/contact" replace />, public: true },
  { path: '/contact',      element: <ContactPage />,     public: true },
  { path: '/help',         element: <Navigate to="/policies?tab=faqs" replace />, public: true },
  { path: '/policies',     element: <PoliciesPage />,    public: true },
  // Old policy URLs (footer links, search engines) land on the matching tab.
  { path: '/terms',        element: <Navigate to="/policies?tab=terms" replace />,    public: true },
  { path: '/privacy',      element: <Navigate to="/policies?tab=privacy" replace />,  public: true },
  { path: '/shipping',     element: <Navigate to="/policies?tab=shipping" replace />, public: true },
  { path: '/faqs',         element: <Navigate to="/policies?tab=faqs" replace />,     public: true },

  // ── Messages (buyer + supplier + admin) ───────────────────────────────────
  {
    path:    "/buyer-dashboard/messages",
    element: withLayout(MessagesPage),
    roles:   [ROLES.BUYER],
  },
  {
    path:    "/supplier-dashboard/messages",
    element: withLayout(MessagesPage),
    roles:   [ROLES.SUPPLIER],
  },
  {
    path:    "/admin-dashboard/messages",
    element: withLayout(MessagesPage),
    roles:   [ROLES.ADMIN],
  },

  // ── Admin ──────────────────────────────────────────────────────────────────
  {
    path:    "/admin-dashboard",
    element: withLayout(AdminDashboard),
    roles:   [ROLES.ADMIN],
  },
  {
    path:    "/admin-dashboard/users",
    element: withLayout(AdminUsersPage),
    roles:   [ROLES.ADMIN],
  },
  {
    path:    "/admin-dashboard/companies",
    element: withLayout(AdminCompaniesPage),
    roles:   [ROLES.ADMIN],
  },
  {
    path:    "/admin-dashboard/verifications",
    element: withLayout(AdminVerificationsPage),
    roles:   [ROLES.ADMIN],
  },
  {
    path:    "/admin-dashboard/reports",
    element: withLayout(AdminReportsPage),
    roles:   [ROLES.ADMIN],
  },
  {
    path:    "/admin-dashboard/enquiries",
    element: withLayout(AdminEnquiriesPage),
    roles:   [ROLES.ADMIN],
  },
];