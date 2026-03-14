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
import { ChatStudioView } from "./views/chat-studio-view";
import { ModelCenterView } from "./views/model-center-view";
import { DeepAnalysisView } from "./views/deep-analysis-view";
import { IdeasView } from "./views/ideas-view";
import { OpportunitiesView } from "./views/opportunities-view";
import { QuickAnalysisView } from "./views/quick-analysis-view";

function App() {
  const [loading, setLoading] = useState(true);
  const [bootDbPath, setBootDbPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [configs, setConfigs] = useState<ModelConfig[]>([]);
  const [profile, setProfile] = useState<ProfileSettings | null>(null);
  const locale = profile?.locale?.startsWith("en") ? "en-US" : "zh-CN";
  const isZh = locale.startsWith("zh");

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
          <h1>{isZh ? "正在初始化本地工作台..." : "Initializing local workspace..."}</h1>
          <p>{isZh ? "正在准备 SQLite 与设置配置。" : "Preparing SQLite and model center settings."}</p>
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
      <WorkspaceLayout bootDbPath={bootDbPath} isZh={isZh}>
        <Routes>
          <Route path="/" element={<Navigate to="/chat" replace />} />
          <Route path="/chat" element={<ChatStudioView isZh={isZh} />} />
          <Route path="/ideas" element={<IdeasView isZh={isZh} />} />
          <Route path="/opportunities" element={<OpportunitiesView isZh={isZh} />} />
          <Route path="/analysis/quick" element={<QuickAnalysisView isZh={isZh} />} />
          <Route path="/analysis/deep" element={<DeepAnalysisView isZh={isZh} />} />
          <Route
            path="/settings/model-center"
            element={
              <ModelCenterView
                isZh={isZh}
                configs={configs}
                profile={profile}
                onConfigsUpdated={setConfigs}
                onProfileUpdated={setProfile}
              />
            }
          />
          <Route path="*" element={<Navigate to="/chat" replace />} />
        </Routes>
      </WorkspaceLayout>
    </HashRouter>
  );
}

export default App;
