import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './features/auth/AuthContext';
import { ProtectedRoute, PublicOnlyRoute } from './features/auth/AuthGuards';
import { LoginPage } from './features/auth/LoginPage';
import { RegisterPage } from './features/auth/RegisterPage';
import { SearchPage } from './features/discovery/SearchPage';
import { GraphExplorerPage } from './features/graph/GraphExplorerPage';
import { MarketingPage } from './features/marketing/MarketingPage';
import { TrashPage } from './features/pages/TrashPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { CollectionDetailPage } from './features/taxonomy/CollectionDetailPage';
import { CollectionsIndexPage } from './features/taxonomy/CollectionsIndexPage';
import { TagDetailPage } from './features/taxonomy/TagDetailPage';
import { WorkspaceShellPage } from './features/workspace/WorkspaceShellPage';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<MarketingPage />} />
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route path="/app" element={<WorkspaceShellPage />} />
            <Route path="/app/pages/:pageId" element={<WorkspaceShellPage />} />
            <Route path="/app/search" element={<SearchPage />} />
            <Route path="/app/graph" element={<GraphExplorerPage />} />
            <Route path="/app/collections" element={<CollectionsIndexPage />} />
            <Route path="/app/collections/:id" element={<CollectionDetailPage />} />
            <Route path="/app/tags/:id" element={<TagDetailPage />} />
            <Route path="/app/trash" element={<TrashPage />} />
            <Route path="/app/settings" element={<SettingsPage />} />
            <Route path="/app/*" element={<WorkspaceShellPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
