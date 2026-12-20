// Client: for now new accounts can only be created as buyers. Set to true to reopen supplier
// sign-up (and set SUPPLIER_SIGNUP_ENABLED=true on the backend). Existing suppliers can still sign in.
export const SUPPLIER_SIGNUP_OPEN = false;

export const ROLES = {
  BUYER:    "buyer",
  SUPPLIER: "supplier",
  ADMIN:    "admin",
};

// Dashboard Routes for each role
export const DASHBOARD_ROUTES = {
  [ROLES.BUYER]:    "/buyer-dashboard",
  [ROLES.SUPPLIER]: "/supplier-dashboard",
  [ROLES.ADMIN]:    "/admin-dashboard",
};

// Allowed paths per role (for route protection)
export const allowedPathsByRole = {
  [ROLES.BUYER]: [
    "/buyer-dashboard",
    "/buyer-dashboard/orders",
    "/buyer-dashboard/cart",
    "/buyer-dashboard/wishlist",
    "/buyer-dashboard/rfqs",
    "/buyer-dashboard/rfqs/new",
    "/buyer-dashboard/rfqs/:id",
    "/buyer-dashboard/contracts",
    "/buyer-dashboard/contracts/:id",
    "/buyer-dashboard/messages",
    "/categories",
    "/products",
    "/products/:id",
    "/edit-profile",
  ],
  [ROLES.SUPPLIER]: [
    "/supplier-dashboard",
    "/supplier-dashboard/rfqs",
    "/supplier-dashboard/rfqs/:id",
    "/supplier-dashboard/quotes",
    "/supplier-dashboard/contracts",
    "/supplier-dashboard/contracts/:id",
    "/supplier-dashboard/orders",
    "/supplier-dashboard/messages",
    "/categories",
    "/products",
    "/products/:id",
    "/supplier-dashboard/catalog",
    "/supplier-dashboard/catalog/new",
    "/supplier-dashboard/catalog/bulk",
    "/supplier-dashboard/catalog/:id/edit",
    "/edit-profile",
  ],
  [ROLES.ADMIN]: [
    "/admin-dashboard",
    "/admin-dashboard/users",
    "/admin-dashboard/companies",
    "/admin-dashboard/verifications",
    "/admin-dashboard/messages",
    "/admin-dashboard/reports",
    "/admin-dashboard/enquiries",
    "/admin-dashboard/categories",
    "/admin-dashboard/traffic",
    "/categories",
    "/products",
    "/products/:id",
    "/edit-profile",
  ],
};
