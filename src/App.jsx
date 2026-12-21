import { Suspense, useEffect, useRef, useState } from "react";
import { Routes, Route, useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { scrollPageTop } from "./utils/scrollTop";
import { trackPageView } from "./utils/analytics";
import { useDispatch, useSelector } from "react-redux";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import { setAuth, toggleLogin } from "./features/auth/authSlice";
import { setRates } from "./features/currency/currencySlice";
import { connectSocket, disconnectSocket } from "./services/socket";
import { api, scheduleProactiveRefresh } from "./services/api";
import { DASHBOARD_ROUTES, allowedPathsByRole } from "./constants";
import { routeConfig } from "./routeConfig";
import { startUpdateCheck, reloadIfUpdated } from "./utils/updateCheck";

import LoginModal from "./pages/LoginModal";
import AddPhoneModal from "./pages/AddPhoneModal";

import "./index.css";

// Pages anyone can browse without an account (Faire-style open browsing) —
// the initial-load guard below must not slap a login modal over these.
const GUEST_BROWSABLE_PREFIXES = [
  '/products', '/categories', '/about', '/blog', '/careers',
  '/contact', '/privacy', '/terms', '/help', '/our-story',
  '/policies', '/shipping', '/faqs',
];
const isGuestBrowsable = (path) =>
  path === '/' || GUEST_BROWSABLE_PREFIXES.some(p => path === p || path.startsWith(p + '/'));

// Keep in sync with GUEST_BROWSABLE_PREFIXES (minus the catalogue, which signed-in roles reach via their own routes).
const PUBLIC_PATHS = ["/about", "/blog", "/careers", "/contact", "/privacy", "/terms", "/help", "/our-story", "/policies", "/shipping", "/faqs"];

// Where a signed-in user must be sent instead of this path, or null if they may stay.
function roleRedirect(userRole, pathname) {
  if (!userRole) return null;
  const currentPath   = pathname.replace(/\/+$/, "");
  const dashboardPath = DASHBOARD_ROUTES[userRole];
  if (PUBLIC_PATHS.some((p) => currentPath === p || currentPath.startsWith(p + "/"))) return null;
  if (currentPath === "") return dashboardPath;
  const allowed = allowedPathsByRole[userRole] || [];
  const isAllowed = allowed.some((p) =>
    p.includes(":") ? new RegExp("^" + p.replace(/:[^/]+/g, "[^/]+") + "$").test(currentPath) : p === currentPath);
  return isAllowed ? null : dashboardPath;
}

export default function App() {
  const dispatch  = useDispatch();
  const navigate  = useNavigate();
  const location  = useLocation();

  // A new release went live while this tab was open: load it on the next page change.
  useEffect(() => { startUpdateCheck(); }, []);
  useEffect(() => { reloadIfUpdated(); }, [location.pathname]);

  // Every link click (footer, menu, cards, policy tabs) starts at the top of the page.
  // Back/forward keeps the browser's position; filters that rewrite the URL (replace) don't jump.
  const navType  = useNavigationType();
  const lastPage = useRef(location);
  useEffect(() => {
    const prev = lastPage.current;
    lastPage.current = location;
    trackPageView(location.pathname, location.search); // every page change counts as a view in Google Analytics
    // The ready-made page's schema.org data describes the first page only: drop it once the visitor moves on.
    if (prev.pathname !== location.pathname) document.querySelectorAll('script[data-prerender]').forEach((el) => el.remove());
    if (navType === "POP") return;
    if (navType === "REPLACE" && prev.pathname === location.pathname) return;
    if (location.hash) {
      document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    const samePage = prev.pathname === location.pathname && prev.search === location.search;
    scrollPageTop(samePage ? "smooth" : "auto");
  }, [location.key]); // eslint-disable-line react-hooks/exhaustive-deps

  const { userRole, token, showLogin } = useSelector((s) => s.auth);

  // When a session expires mid-task (e.g. filling a form), remember where the
  // user was so we can return them there after re-login instead of sending them
  // to the generic dashboard and losing their in-progress work.
  const returnPathRef = useRef(null);

  // ── 0. Fetch live INR→* exchange rates once on startup ──────────────────
  // jsdelivr CDN mirrors @fawazahmed0/currency-api and sets CORS: * — safe
  // from any origin. data.inr carries every currency's rate relative to
  // INR (data.inr.usd, data.inr.eur, ...) in one response. Falls back to
  // rough approximations if the CDN is unreachable so the currency
  // selector always works even offline.
  useEffect(() => {
    const FALLBACK_RATES = { usd: 0.012, eur: 0.011, gbp: 0.0095, aud: 0.018, cad: 0.016, sgd: 0.016, aed: 0.044, sar: 0.045 };
    fetch('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/inr.json')
      .then(r => r.json())
      .then(data => dispatch(setRates(data.inr && Object.keys(data.inr).length ? data.inr : FALLBACK_RATES)))
      .catch(() => dispatch(setRates(FALLBACK_RATES)));
  }, [dispatch]);

  // ── 1. Restore auth from localStorage on first load ─────────────────────
  useEffect(() => {
    const storedToken = localStorage.getItem("token");
    const storedRole  = localStorage.getItem("role");
    const storedName  = localStorage.getItem("name");

    if (storedToken && storedRole) {
      dispatch(
        setAuth({
          token:    storedToken,
          userRole: storedRole,
          userName: storedName || "",
        })
      );
      // Start the proactive refresh cycle immediately so the access token is
      // silently rotated before it expires — the user never sees a 401.
      scheduleProactiveRefresh();
    } else if (!isGuestBrowsable(location.pathname)) {
      dispatch(toggleLogin(true));
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── 2. Handle token expiry fired by api.js (401 + refresh failed) ───────
  // Do NOT navigate away — that would destroy any in-progress form the user is
  // filling. Instead, show the login modal over the current page. returnPathRef
  // saves the current path so handleAuthSuccess can bring the user right back.
  useEffect(() => {
    const onExpired = () => {
      returnPathRef.current = location.pathname;
      dispatch(setAuth({ token: null, userRole: null, userName: null }));
      dispatch(toggleLogin(true));
    };
    window.addEventListener("auth:expired", onExpired);
    return () => window.removeEventListener("auth:expired", onExpired);
  }, [dispatch, location.pathname]);

  // ── 2b. Keep Redux token in sync after silent refresh ────────────────────
  // api.js silently rotates tokens in localStorage every 15 min. Without this,
  // Redux keeps the original expired token, and the socket never reconnects
  // with a fresh credential after a network drop.
  useEffect(() => {
    const onRefreshed = (e) => {
      dispatch(setAuth({
        token:    e.detail.token,
        userRole: localStorage.getItem("role"),
        userName: localStorage.getItem("name") || "",
      }));
    };
    window.addEventListener("auth:token-refreshed", onRefreshed);
    return () => window.removeEventListener("auth:token-refreshed", onRefreshed);
  }, [dispatch]);

  // ── 3. Socket lifecycle — connect when token is available ────────────────
  useEffect(() => {
    if (token) {
      connectSocket(token);
    }
    return () => disconnectSocket();
  }, [token]);

  // ── 3b. Prompt buyers/suppliers without a phone on file to add one ───────
  // Admin accounts are excluded — they're created by other admins, not via
  // this public signup form, and don't need contact-for-orders follow-up.
  // Checked once per browser session (not on every nav) so it doesn't nag.
  const [showAddPhone, setShowAddPhone] = useState(false);
  useEffect(() => {
    if (!token || !userRole || userRole === 'admin') return;
    if (sessionStorage.getItem('phoneCheckDone') === '1') return;

    api.getMe()
      .then(me => { if (!me?.phone_number) setShowAddPhone(true); })
      .catch(() => {})
      .finally(() => sessionStorage.setItem('phoneCheckDone', '1'));
  }, [token, userRole]);

  // ── 4. Role-based redirect guard ────────────────────────────────────────
  // Decided during render too, so a page the role may not open is never mounted
  // (it would otherwise fire its API calls and get 403s before the redirect).
  // On a fresh page load the store is filled from localStorage one effect later, so read it directly too.
  const knownRole  = userRole || (localStorage.getItem("token") ? localStorage.getItem("role") : null);
  const redirectTo = roleRedirect(knownRole, location.pathname);
  useEffect(() => {
    if (redirectTo) navigate(redirectTo, { replace: true });
  }, [redirectTo, navigate]);

  // ── 5. Called by LoginModal after successful login / register ────────────
  // If the session expired mid-task, return to the saved path (preserving the
  // form the user was filling). Otherwise send them to their role dashboard.
  const handleAuthSuccess = (role) => {
    const returnTo = returnPathRef.current;
    returnPathRef.current = null;
    navigate(returnTo || DASHBOARD_ROUTES[role], { replace: true });
  };

  return (
    <>
      {redirectTo ? null : (
      <Suspense fallback={<div style={{ minHeight: "100vh", background: "#FDF9F1" }} />}>
      <Routes>
        {routeConfig.map(({ path, element }) => (
          <Route key={path} path={path} element={element} />
        ))}

        {/* 404 */}
        <Route
          path="*"
          element={
            <div className="min-h-screen flex items-center justify-center">
              <div className="text-center">
                <div className="text-6xl font-black text-gray-200 mb-4">404</div>
                <h2 className="text-xl font-bold text-gray-800 mb-2">Page not found</h2>
                <button
                  className="btn-primary px-6 py-2.5 rounded-xl text-sm mt-4"
                  onClick={() => navigate("/")}
                >
                  Go Home
                </button>
              </div>
            </div>
          }
        />
      </Routes>
      </Suspense>
      )}

      {/* Login Modal — onSubmit triggers post-auth navigation */}
      {showLogin && <LoginModal onSubmit={handleAuthSuccess} />}

      {showAddPhone && <AddPhoneModal onDone={() => setShowAddPhone(false)} />}

      <ToastContainer
        position="top-right"
        autoClose={3000}
        newestOnTop
        closeOnClick
        pauseOnHover
        toastStyle={{
          fontFamily: "'DM Sans', system-ui, sans-serif",
          fontSize: 13,
          color: '#5B4632',
          background: '#FDF9F1',
          border: '1px solid #E3D5C1',
          borderRadius: 4,
          boxShadow: '0 8px 24px rgba(43,32,22,0.12)',
        }}
      />
    </>
  );
}