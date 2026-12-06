import { useState, lazy, Suspense } from "react";
import { Routes, Route, Link, Navigate, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Menu, ShoppingBasket, ArrowLeft } from "lucide-react";
import { api, ApiError, refreshCsrf } from "./api/client";
import type { User } from "./types";
import { Loading, ErrorState } from "./components/ui";
import { MapBottomSheet } from "./features/map/MapBottomSheet";
import Welcome from "./features/auth/Welcome";
import Capture from "./features/shopping-list/Capture";
import MatchedProducts from "./features/shopping-list/MatchedProducts";
import Review from "./features/shopping-list/Review";
import Preferences, { Searching } from "./features/shopping-list/Preferences";
import Comparison from "./features/store-comparison/Comparison";
import Session from "./features/shopping-list/Session";
import Receipts from "./features/receipts/Receipts";
import ReceiptUpload from "./features/receipts/ReceiptUpload";
import ReceiptReview from "./features/receipts/ReceiptReview";
import Twin from "./features/digital-twin/Twin";
import Settings from "./pages/Settings";
import Sources from "./pages/Sources";
import History from "./pages/History";
import Developer from "./pages/Developer";

const Profile = lazy(() => import("./features/digital-twin/Profile"));
async function identity() {
  try {
    return await api<User>("/auth/me");
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 401) throw e;
    await refreshCsrf();
    const user = await api<User>("/auth/guest", "POST");
    await refreshCsrf();
    return user;
  }
}
export default function App() {
  const config = useQuery({
    queryKey: ["config"],
    queryFn: () =>
      api<{
        aiProvider: string;
        demoEnabled: boolean;
        catalogMode: string;
        devTools: boolean;
      }>("/auth/config"),
  });
  const cloudAi = config.data?.aiProvider === "openrouter";
  const localAi = config.data?.aiProvider === "ollama";
  const me = useQuery({ queryKey: ["me"], queryFn: identity, retry: false });
  const [menu, setMenu] = useState(false);
  const location = useLocation();
  if (me.error)
    return (
      <ErrorState
        error={new Error("We couldn't connect. Your shopping is still saved.")}
        retry={() => me.refetch()}
      />
    );
  if (!me.data) return <Loading label="Getting your shopping list ready…" />;
  const user = me.data;
  return (
    <div className="consumer-app">
      <header className="consumer-header">
        <Link to="/" className="brand">
          <ShoppingBasket size={25} />
          Shopping Twin<span className="brand-dot">.</span>
        </Link>
        <button
          className="icon-button"
          aria-label="Open menu"
          onClick={() => setMenu(true)}
        >
          <Menu />
        </button>
      </header>
      {menu && (
        <MapBottomSheet
          title="Make yourself at home"
          onClose={() => setMenu(false)}
        >
          <nav className="drawer-nav" aria-label="Main navigation">
            {[
              ["/", "New shopping list"],
              ["/history", "Shopping history"],
              ["/receipts", "My receipts"],
              ["/profile", "My Shopping Twin"],
              ["/preferences", "My shopping preferences"],
              ["/settings", "Settings"],
              ["/sources", "Help & demo information"],
              ["/account", "Save your shopping / sign in"],
              ...(config.data?.devTools && user.role === "ADMIN"
                ? [["/dev", "Developer tools"]]
                : []),
            ].map(([to, label]) => (
              <Link key={to} to={to} onClick={() => setMenu(false)}>
                {label}
                <span aria-hidden="true">↗</span>
              </Link>
            ))}
          </nav>
          <p className="fine">
            Your shopping is saved on this browser. Create an account to keep
            access on other devices.
          </p>
        </MapBottomSheet>
      )}
      <main
        className={
          "consumer-content " +
          (location.pathname.includes("/results") ||
          location.pathname.includes("/stores/") ||
          location.pathname.includes("/comparisons/") ||
          location.pathname === "/dev"
            ? "results-content"
            : location.pathname === "/profile"
              ? "profile-content"
              : "")
        }
      >
        <Routes>
          <Route
            path="/"
            element={
              <Capture demo={user.demo} localAi={localAi} cloudAi={cloudAi} />
            }
          />
          <Route path="/shopping/new" element={<Navigate to="/" replace />} />
          <Route path="/shopping/:id/review" element={<Review />} />
          <Route path="/shopping/:id/products" element={<MatchedProducts />} />
          <Route path="/shopping/:id/preferences" element={<Preferences />} />
          <Route path="/shopping/:id/searching" element={<Searching />} />
          <Route path="/shopping/:listId/results" element={<Comparison />} />
          <Route
            path="/shopping/:listId/stores/:storeId"
            element={<Comparison />}
          />
          <Route path="/comparisons/:id" element={<Comparison />} />
          <Route path="/sessions/:id" element={<Session />} />
          <Route path="/shopping/session/:id" element={<Session />} />
          <Route
            path="/shopping/session/:sessionId/receipt"
            element={
              <ReceiptUpload
                demo={user.demo}
                localAi={localAi}
                cloudAi={cloudAi}
              />
            }
          />
          <Route path="/receipts" element={<Receipts />} />
          <Route
            path="/receipts/new"
            element={
              <ReceiptUpload
                demo={user.demo}
                localAi={localAi}
                cloudAi={cloudAi}
              />
            }
          />
          <Route path="/receipts/:id" element={<ReceiptReview />} />
          <Route
            path="/profile"
            element={
              <Suspense fallback={<Loading layout="profile" label="Loading your Shopping Twin…" />}>
                <Profile />
              </Suspense>
            }
          />
          <Route path="/preferences" element={<Twin />} />
          <Route path="/twin" element={<Twin />} />
          <Route path="/history" element={<History />} />
          <Route
            path="/dev"
            element={
              <Developer
                admin={user.role === "ADMIN"}
                aiProvider={config.data?.aiProvider || "unknown"}
              />
            }
          />
          <Route path="/settings" element={<Settings cloudAi={cloudAi} />} />
          <Route
            path="/sources"
            element={
              <Sources
                admin={user.role === "ADMIN"}
                localAi={localAi}
                cloudAi={cloudAi}
                live={config.data?.catalogMode === "live"}
              />
            }
          />
          <Route
            path="/account"
            element={
              <>
                <Link className="back-link" to="/">
                  <ArrowLeft size={18} />
                  Back to shopping
                </Link>
                <Welcome cloudAi={cloudAi} />
              </>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer className="consumer-footer">
        Made for your everyday.
        <span>
          {cloudAi
            ? "DeepSeek cloud AI · review every result"
            : localAi
              ? "Local AI · review every result"
              : "Demo · simulated extraction"}
          {config.data?.catalogMode === "live"
            ? " · source prices and marked estimates"
            : config.data?.demoEnabled
              ? " · synthetic prices"
              : ""}
        </span>
      </footer>
    </div>
  );
}
