import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import useSessionStore from './store/useSessionStore';
import useJourneyStore from './store/useJourneyStore';
import { ToastProvider } from './components/gamification/XPToast';
import Sidebar from './components/layout/Sidebar';
import BottomNav from './components/layout/BottomNav';
import CommandPalette from './components/layout/CommandPalette';
import JourneyHub from './pages/JourneyHub';
import JourneyLayout from './pages/JourneyLayout';
import Dashboard from './pages/Dashboard';
import GraphView from './pages/GraphView';
import AskAI from './pages/AskAI';
import Missions from './pages/Missions';
import BattleMode from './pages/BattleMode';
import Leaderboard from './components/leaderboard/Leaderboard';

function AppContent() {
  const initSession = useSessionStore(s => s.initSession);
  const activeJourneyId = useJourneyStore(s => s.activeJourneyId);
  const location = useLocation();

  useEffect(() => {
    initSession();
  }, [initSession]);

  // Show sidebar/nav only inside a journey
  const isInsideJourney = location.pathname.startsWith('/journey/');

  return (
    <div className="flex h-screen overflow-hidden" style={{ backgroundColor: '#050508' }}>
      {isInsideJourney && <Sidebar />}

      <main className="min-h-0 min-w-0 flex-1 h-full overflow-hidden flex flex-col">
        <Routes>
          {/* Home — Journey Hub */}
          <Route path="/" element={<JourneyHub />} />

          {/* Journey context — isolated */}
          <Route path="/journey/:journeyId" element={<JourneyLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="graph" element={<GraphView />} />
            <Route path="ask" element={<AskAI />} />
            <Route path="missions" element={<Missions />} />
          </Route>

          {/* Global (not journey-scoped) */}
          <Route path="/battle" element={<BattleMode />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
        </Routes>
      </main>

      {isInsideJourney && <BottomNav />}
      {isInsideJourney && <CommandPalette />}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AppContent />
      </ToastProvider>
    </BrowserRouter>
  );
}
