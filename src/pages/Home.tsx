import { useEffect, useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { site } from '../data/site';
import { jumpTo, ScrollTrigger } from '../lib/scroll';
import { About } from '../sections/About';
import { Contact } from '../sections/Contact';
import { Hero } from '../sections/Hero';
import { Skills } from '../sections/Skills';
import { Works } from '../sections/Works';

export function Home() {
  const { hash, key } = useLocation();

  useEffect(() => {
    document.title = `${site.name} — ${site.role.toLowerCase()}`;
  }, []);

  // Arriving at /#section: jump there before paint, and again once pins and fonts settle.
  useLayoutEffect(() => {
    if (!hash) return;
    const go = () => {
      const el = document.getElementById(hash.slice(1));
      if (el) jumpTo(el);
    };
    go();
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (cancelled) return;
      ScrollTrigger.refresh();
      go();
    });
    return () => {
      cancelled = true;
    };
  }, [hash, key]);

  return (
    <>
      <Hero />
      <Works />
      <Skills />
      <About />
      <Contact />
    </>
  );
}
