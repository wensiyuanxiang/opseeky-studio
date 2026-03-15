import { useEffect, useState } from "react";
import { Navigate, HashRouter, Route, Routes, useSearchParams } from "react-router-dom";

import "./App.css";
import { GlobalChatProvider } from "./contexts/global-chat-context";
import { WorkspaceLayout } from "./components/workspace-layout";
import {
  initStorage,
  listModelConfigs,
  loadProfileSettings,
} from "./lib/storage-api";
import type { ModelConfig, ProfileSettings } from "./types/storage";
import { ChatStudioView } from "./views/chat-studio-view";
import { SettingsView } from "./views/settings-view";
import { IdeasView } from "./views/ideas-view";
import { OpportunitiesView } from "./views/opportunities-view";
import { OpportunityDetailView } from "./views/opportunity-detail-view";
import { PersonaChatView } from "./views/persona-chat-view";
import { QuickAnalysisView } from "./views/quick-analysis-view";
import { ProjectsView } from "./views/projects-view";
import { ProjectDetailView } from "./views/project-detail-view";
import { ProductsView } from "./views/products-view";
import { ProductDetailView } from "./views/product-detail-view";
import { AgentsView } from "./views/agents-view";

function RedirectDeepAnalysis() {
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("sessionId");
  return <Navigate to={sessionId ? `/opportunities/${sessionId}` : "/opportunities"} replace />;
}

function App() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [configs, setConfigs] = useState<ModelConfig[]>([]);
  const [profile, setProfile] = useState<ProfileSettings | null>(null);
  const locale = profile?.locale?.startsWith("en") ? "en-US" : "zh-CN";
  const isZh = locale.startsWith("zh");

  useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      try {
        await initStorage();
        const [modelConfigs, profileSettings] = await Promise.all([
          listModelConfigs(),
          loadProfileSettings(),
        ]);
        if (!mounted) return;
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
      <GlobalChatProvider>
      <WorkspaceLayout isZh={isZh}>
        <Routes>
          <Route path="/" element={<Navigate to="/chat" replace />} />
          <Route path="/chat" element={<ChatStudioView isZh={isZh} />} />
          <Route path="/agents" element={<AgentsView isZh={isZh} />} />
          <Route path="/ideas" element={<IdeasView isZh={isZh} />} />
          <Route path="/opportunities" element={<OpportunitiesView isZh={isZh} />} />
          <Route path="/opportunities/:id" element={<OpportunityDetailView isZh={isZh} />} />
          <Route path="/opportunities/:id/persona/:personaId" element={<PersonaChatView isZh={isZh} />} />
          <Route path="/projects" element={<ProjectsView isZh={isZh} />} />
          <Route path="/projects/:id" element={<ProjectDetailView isZh={isZh} />} />
          <Route path="/products" element={<ProductsView isZh={isZh} />} />
          <Route path="/products/:id" element={<ProductDetailView isZh={isZh} />} />
          <Route path="/analysis/quick" element={<QuickAnalysisView isZh={isZh} />} />
          <Route path="/analysis/deep" element={<RedirectDeepAnalysis />} />
          <Route
            path="/settings"
            element={
              <SettingsView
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
      </GlobalChatProvider>
    </HashRouter>
  );
}

export default App;
