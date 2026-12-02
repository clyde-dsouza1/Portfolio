import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { site } from '../data/site';
import { fx } from '../fx/fx';
import { notify } from '../type/NoticeToast';
import './pages.css';

/** 404 as a death screen: a giant 死 bleeding in, then a way back. */
export default function NotFound() {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = `死 — page not found — ${site.name}`;
    const t = window.setTimeout(() => notify('notFound', site.notices.notFound), 1600);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <section className="death" aria-labelledby="death-title">
      <span className="death__glyph boil-strong" lang="zh-Hant" aria-hidden="true" title="死: death">
        死
      </span>
      <div className="death__text">
        <p className="death__kicker">404 · Death</p>
        <h1 id="death-title" className="death__title">
          This page has died.
        </h1>
        <p className="death__sub">The path you followed leads nowhere. Unseen Aid did not trigger.</p>
        <a
          className="death__btn"
          href="/"
          onClick={(e) => {
            e.preventDefault();
            fx.cut({ title: 'Resurrection', cjk: '回生', chapter: '再起', variant: 'crimson', frames: 1, during: () => navigate('/') });
          }}
        >
          Resurrect <span aria-hidden="true">↺</span>
        </a>
      </div>
    </section>
  );
}
