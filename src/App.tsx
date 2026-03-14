import { useEffect, useState } from "react";
import { Navigate, HashRouter, Route, Routes } from "react-router-dom";

import "./App.css";
import { WorkspaceLayout } from "./components/workspace-layout";
import {
  initStorage,
  listModelConfigs,
  loadProfileSettings,
} from "./lib/storage-api";
import type { ModelConfig, ProfileSettings } from "./types/storage";
import { ModelCenterView } from "./views/model-center-view";
import {
  CommunityView,
  CreativityView,
  DeepAnalysisView,
  IdeasView,
  MvpBoardView,
  OpportunitiesView,
  QuickAnalysisView,
  ResearchToolsView,
} from "./views/workspace-views";

function App() {
  const [loading, setLoading] = useState(true);
  const [bootDbPath, setBootDbPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [configs, setConfigs] = useState<ModelConfig[]>([]);
  const [profile, setProfile] = useState<ProfileSettings | null>(null);

  useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      try {
        const storage = await initStorage();
        const [modelConfigs, profileSettings] = await Promise.all([
          listModelConfigs(),
          loadProfileSettings(),
        ]);
        if (!mounted) return;
        setBootDbPath(storage.dbPath);
        setConfigs(modelConfigs);
        setProfile(profileSettings);
      } catch (unknownError) {
        if (!mounted) return;
        setError(String(unknownError));
      } finally {
        if (!mounted) return;
        setLoading(false);
      }
    }
    bootstrap();
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="boot-screen">
        <div className="boot-card">
          <img src="/opseeky-logo.svg" alt="OpSeeky logo" />
          <h1>Initializing local workspace...</h1>
          <p>Preparing SQLite and model center settings.</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="boot-screen">
        <div className="boot-card error">
          <h1>Startup failed</h1>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  return (
    <HashRouter>
      <WorkspaceLayout bootDbPath={bootDbPath}>
        <Routes>
          <Route path="/" element={<Navigate to="/opportunities" replace />} />
          <Route path="/ideas" element={<IdeasView />} />
          <Route path="/creativity" element={<CreativityView />} />
          <Route path="/opportunities" element={<OpportunitiesView />} />
          <Route path="/analysis/quick" element={<QuickAnalysisView />} />
          <Route path="/analysis/deep" element={<DeepAnalysisView />} />
          <Route path="/mvp-board" element={<MvpBoardView />} />
          <Route path="/research-tools" element={<ResearchToolsView />} />
          <Route path="/community" element={<CommunityView />} />
          <Route
            path="/settings/model-center"
            element={
              <ModelCenterView
                configs={configs}
                profile={profile}
                onConfigsUpdated={setConfigs}
                onProfileUpdated={setProfile}
              />
            }
          />
          <Route path="*" element={<Navigate to="/opportunities" replace />} />
        </Routes>
      </WorkspaceLayout>
    </HashRouter>
  );
}

export default App;
