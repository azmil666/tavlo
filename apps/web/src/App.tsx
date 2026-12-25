import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthPlaceholderPage } from './features/auth/AuthPlaceholderPage';
import { MarketingPage } from './features/marketing/MarketingPage';
import { WorkspaceShellPage } from './features/workspace/WorkspaceShellPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<MarketingPage />} />
        <Route path="/login" element={<AuthPlaceholderPage mode="login" />} />
        <Route path="/register" element={<AuthPlaceholderPage mode="register" />} />
        <Route path="/app" element={<WorkspaceShellPage />} />
        <Route path="/app/*" element={<WorkspaceShellPage />} />
      </Routes>
    </BrowserRouter>
  );
}
