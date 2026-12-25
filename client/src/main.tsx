import "@fontsource-variable/shantell-sans/bnce.css";
import "@fontsource-variable/figtree";
import "./styles.css";
import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from "react-router";
import { Edge, Shore } from "./components/Shore.tsx";
import { BlendPage } from "./pages/BlendPage.tsx";
import { PondPageView } from "./pages/Pond.tsx";
import { PrivacyPage } from "./pages/Privacy.tsx";
import { TermsPage } from "./pages/Terms.tsx";

function App() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, hash]);
  return (
    <>
      <div className="paint" aria-hidden="true" />
      {pathname !== "/" && <header><Link to="/" className="logo">Pondmates</Link></header>}
      <Routes>
        <Route path="/" element={<PondPageView />} />
        <Route path="/new" element={<Navigate to="/#blend" replace />} />
        <Route path="/b/:code" element={<BlendPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="*" element={<main><Shore last><h1>No ducks here</h1><p className="lead">That page doesn’t exist.</p><Link className="btn" to="/">Back to the pond</Link></Shore></main>} />
      </Routes>
      <footer><Edge side="top" /><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link><span>Not affiliated with Apple or Spotify.</span></footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>);
