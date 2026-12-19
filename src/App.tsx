import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { FxLayer } from './fx/FxLayer';
import { Stage } from './stage/Stage';
import { NoticeToast } from './type/NoticeToast';
import { AmbientPlayer } from './ui/AmbientPlayer';

/** One screen. Every route renders the stage; it reads the URL itself (/work/:slug, 404). */
export function App() {
  return (
    <BrowserRouter>
      <main id="main" className="app">
        <Routes>
          <Route path="*" element={<Stage />} />
        </Routes>
      </main>
      <NoticeToast />
      <AmbientPlayer />
      <FxLayer />
    </BrowserRouter>
  );
}
