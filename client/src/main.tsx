import "@fontsource/bagel-fat-one/latin.css";
import "@fontsource-variable/figtree";
import "./styles.css";
import "./blend.css";
import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Route, Routes, useLocation } from "react-router";
import { BlendPage } from "./pages/BlendPage.tsx";
import { NewPage } from "./pages/New.tsx";
import { PondPageView } from "./pages/Pond.tsx";
import { PrivacyPage } from "./pages/Privacy.tsx";

function App() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <>
      <header><Link to="/" className="logo">Pondmates</Link></header>
      <Routes>
        <Route path="/" element={<PondPageView />} />
        <Route path="/new" element={<NewPage />} />
        <Route path="/b/:code" element={<BlendPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="*" element={<main className="narrow"><h1>No ducks here</h1><p className="lead">That page doesn’t exist.</p><Link className="btn" to="/">Back to the pond</Link></main>} />
      </Routes>
      <footer><Link to="/privacy">Privacy</Link><span>Not affiliated with Apple or Spotify.</span></footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>);
