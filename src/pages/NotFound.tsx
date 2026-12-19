import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { site } from '../data/site';
import { fx } from '../fx/fx';
import { AsciiTitle } from '../type/AsciiTitle';
import { notify } from '../type/NoticeToast';
import './pages.css';

/** 404 as a death screen: a giant ASCII 404 in silhouette, then Abort, Retry, Resurrect? */
export default function NotFound() {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = `404 — page not found — ${site.name}`;
    const t = window.setTimeout(() => notify('notFound', site.notices.notFound), 1600);
    return () => window.clearTimeout(t);
  }, []);

  const resurrect = () =>
    fx.cut({ title: 'Resurrection', chapter: 'RETRY', frames: 1, during: () => navigate('/') });

  return (
    <section className="death sect hand-col" aria-labelledby="death-title">
      <div className="death__inner wrap">
        <div className="death__glyph">
          <AsciiTitle text="404" heading={false} trigger="mount" maxSize="40px" />
        </div>
        <div className="death__text">
          <p className="death__kicker">FATAL ERROR 404 · DEATH</p>
          <h1 id="death-title" className="death__title">
            This page has died.
          </h1>
          <p className="death__sub">
            The path you followed leads nowhere. Unseen Aid did not trigger.
          </p>
          <p className="death__prompt">
            <span aria-hidden="true">Abort, Retry, </span>
            <a
              className="death__btn btn"
              href="/"
              onClick={(e) => {
                e.preventDefault();
                resurrect();
              }}
            >
              Resurrect
            </a>
            <span aria-hidden="true">?</span>
            <span className="caret" aria-hidden="true" />
          </p>
        </div>
      </div>
    </section>
  );
}
