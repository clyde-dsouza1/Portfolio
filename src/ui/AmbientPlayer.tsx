import { useEffect, useRef, useState } from 'react';
import { site } from '../data/site';
import './player.css';

/** Corner ambient player. Off by default, never autoplays, hidden until tracks are listed. */
export function AmbientPlayer() {
  const tracks = site.tracks;
  const audio = useRef<HTMLAudioElement>(null);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    a.volume = 0.45;
    if (playing) a.play().catch(() => setPlaying(false));
    else a.pause();
  }, [playing, i]);

  if (!tracks.length) return null;
  const t = tracks[i];

  return (
    <div className={`player ${open ? 'is-open' : ''} ${playing ? 'is-playing' : ''}`}>
      <audio ref={audio} src={t.src} preload="none" onEnded={() => setI((v) => (v + 1) % tracks.length)} />
      {open && (
        <div className="player__panel" id="player-panel">
          <div className="player__bar" aria-hidden="true">
            <span>PLAYER.EXE</span>
            <span>{playing ? '> PLAY' : '|| STOP'}</span>
          </div>
          <p className="player__now">
            <b>{t.title}</b>
            <span>{t.artist}</span>
          </p>
          <p className="player__lic">{t.license}</p>
          <div className="player__ctrls">
            <button type="button" className="rbtn" onClick={() => setPlaying((p) => !p)}>
              {playing ? 'Pause' : 'Play'}
            </button>
            {tracks.length > 1 && (
              <button type="button" className="rbtn" onClick={() => setI((v) => (v + 1) % tracks.length)}>
                Next
              </button>
            )}
          </div>
        </div>
      )}
      <button
        type="button"
        className="player__toggle"
        aria-expanded={open}
        aria-controls="player-panel"
        aria-label={open ? 'Close music player' : 'Open music player'}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="player__disc" aria-hidden="true">
          {playing ? 'd|b' : 'o-o'}
        </span>
      </button>
    </div>
  );
}
