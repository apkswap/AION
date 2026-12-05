import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { useAuth } from './local/auth';
import { Toaster } from '@project/components/ui/sonner';
import { MeProvider, Splash } from './lib/me';
import AuthScreen from './components/AuthScreen';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Projects from './pages/Projects';
import ProjectDetail from './pages/ProjectDetail';
import Documents from './pages/Documents';
import DocumentView from './pages/DocumentView';
import Team from './pages/Team';
import Plugins from './pages/Plugins';
import Runs from './pages/Runs';
import Models from './pages/Models';
import Gateway from './pages/Gateway';

document.documentElement.classList.toggle('dark', localStorage.getItem('aion-theme') !== 'light');

export default function App() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <Splash />;
  if (!user) return <AuthScreen />;
  return (
    <MeProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/projects/:id" element={<ProjectDetail />} />
            <Route path="/documents" element={<Documents />} />
            <Route path="/approvals" element={<Documents approvals />} />
            <Route path="/documents/:id" element={<DocumentView />} />
            <Route path="/team" element={<Team />} />
            <Route path="/plugins" element={<Plugins />} />
            <Route path="/runs" element={<Runs />} />
            <Route path="/models" element={<Models />} />
            <Route path="/gateway" element={<Gateway />} />
            <Route path="*" element={<Dashboard />} />
          </Route>
        </Routes>
      </BrowserRouter>
      <Toaster />
    </MeProvider>
  );
}
