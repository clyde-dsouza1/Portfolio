import { lazy, Suspense, useEffect, useLayoutEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import { BoilFilter } from './fx/BoilFilter';
import { FxLayer } from './fx/FxLayer';
import { useReducedMotion } from './lib/motion';
import { jumpTo, ScrollTrigger, startSmoothScroll, stopSmoothScroll } from './lib/scroll';
import { NoticeToast } from './type/NoticeToast';
import { AmbientPlayer } from './ui/AmbientPlayer';
import { Nav } from './ui/Nav';
import { Home } from './pages/Home';

gsap.registerPlugin(useGSAP, ScrollTrigger);

const ProjectPage = lazy(() => import('./pages/ProjectPage'));
const NotFound = lazy(() => import('./pages/NotFound'));

/** Lenis smooth scroll on, unless the visitor prefers reduced motion. */
function SmoothScroll() {
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    startSmoothScroll();
    return () => stopSmoothScroll();
  }, [reduced]);
  useEffect(() => {
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  }, []);
  return null;
}

/** New route → top of page (Home handles #hash targets itself). */
function ScrollManager() {
  const { pathname, hash } = useLocation();
  useLayoutEffect(() => {
    if (!hash) jumpTo(0);
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(id);
  }, [pathname, hash]);
  return null;
}

export function App() {
  return (
    <BrowserRouter>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <BoilFilter />
      <SmoothScroll />
      <ScrollManager />
      <Nav />
      <main id="main">
        <Suspense fallback={<div style={{ minHeight: '100vh' }} />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/work/:slug" element={<ProjectPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <NoticeToast />
      <AmbientPlayer />
      <FxLayer />
    </BrowserRouter>
  );
}
