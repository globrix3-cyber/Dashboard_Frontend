import { ROLES } from "./constants";

import { lazy, Suspense } from "react";
import { Navigate } from "react-router-dom";

// The home page loads with the site; every other page is fetched only when it is opened,
// so a first-time visitor does not download the dashboards, admin screens, etc.
import LandingPage from "./pages/LandingPage";

const page  = (load) => lazy(load);
const named = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })));

const DashboardLayout   = page(() => import("./layouts/DashboardLayout"));
const ProductsPage      = page(() => import("./pages/ProductsPage"));
const ProductDetailPage = page(() => import("./pages/ProductDetailPage"));
const EditProfile       = page(() => import("./pages/EditProfile"));
const BuyerDashboard    = page(() => import("./pages/BuyerDashboard"));
const SupplierDashboard = page(() => import("./pages/SupplierDashboard"));
const BuyerRFQsPage     = page(() => import("./pages/BuyerRFQsPage"));
const BuyerRFQDetail    = page(() => import("./pages/BuyerRFQDetail"));
const BuyerOrdersPage   = page(() => import("./pages/BuyerOrdersPage"));
const BuyerCartPage     = page(() => import("./pages/BuyerCartPage"));
const BuyerWishlistPage = page(() => import("./pages/BuyerWishlistPage"));
const CreateRFQForm     = page(() => import("./pages/CreateRFQForm"));
const ContractsListPage = page(() => import("./pages/ContractsListPage"));
const ContractPage      = page(() => import("./pages/ContractPage"));
const SupplierCatalog   = page(() => import("./pages/SupplierCatalog"));
const ListProduct       = page(() => import("./pages/ListProduct"));
const AdminCategoriesPage = page(() => import("./pages/AdminCategoriesPage"));
const AdminTrafficPage = page(() => import("./pages/AdminTrafficPage"));
const BulkUploadProducts = page(() => import("./pages/BulkUploadProducts"));
const AdminDashboard    = page(() => import("./pages/AdminDashboard"));
const MessagesPage      = page(() => import("./pages/MessagesPage"));
const CategoriesPage    = page(() => import("./pages/CategoriesPage"));
const AboutPage         = page(() => import("./pages/site/AboutPage"));
const ContactPage       = page(() => import("./pages/site/ContactPage"));
const BlogPage          = page(() => import("./pages/site/BlogPage"));
const PoliciesPage      = page(() => import("./pages/site/PoliciesPage"));

const adminPages = () => import("./pages/AdminPages");
const AdminUsersPage         = named(adminPages, "AdminUsersPage");
const AdminCompaniesPage     = named(adminPages, "AdminCompaniesPage");
const AdminVerificationsPage = named(adminPages, "AdminVerificationsPage");
const AdminReportsPage       = named(adminPages, "AdminReportsPage");
const AdminEnquiriesPage     = named(adminPages, "AdminEnquiriesPage");

const supplierPages = () => import("./pages/SupplierPages");
const SupplierRFQsPage   = named(supplierPages, "SupplierRFQsPage");
const SupplierRFQDetail  = named(supplierPages, "SupplierRFQDetail");
const SupplierQuotesPage = named(supplierPages, "SupplierQuotesPage");
const SupplierOrdersPage = named(supplierPages, "SupplierOrdersPage");

// Wrap a page component in the dashboard layout
// The inner Suspense keeps the header in place while the next page loads.
const withLayout = (Component) => (
  <DashboardLayout>
    <Suspense fallback={null}><Component /></Suspense>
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
    element: <DashboardLayout fullBleed><Suspense fallback={null}><BuyerDashboard /></Suspense></DashboardLayout>,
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
    path:    "/supplier-dashboard/catalog/bulk",
    element: withLayout(BulkUploadProducts),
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
    path:    "/admin-dashboard/categories",
    element: withLayout(AdminCategoriesPage),
    roles:   [ROLES.ADMIN],
  },
  {
    path:    "/admin-dashboard/traffic",
    element: withLayout(AdminTrafficPage),
    roles:   [ROLES.ADMIN],
  },
  {
    path:    "/admin-dashboard/enquiries",
    element: withLayout(AdminEnquiriesPage),
    roles:   [ROLES.ADMIN],
  },
];