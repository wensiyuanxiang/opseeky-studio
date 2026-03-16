import { FormEvent, useMemo, useState } from "react";
import { Cpu, Save, Trash2, CheckCircle2 } from "lucide-react";

import {
  deleteModelConfig,
  saveProfileSettings,
  upsertModelConfig,
} from "../lib/storage-api";
import type { ModelConfig, ProfileSettings } from "../types/storage";
import { DropdownSelect } from "../components/dropdown-select";

type ProviderPreset = {
  id: string;
  label: string;
  suggestedBaseUrl: string;
  suggestedModel: string;
};

const providerPresets: ProviderPreset[] = [
  {
    id: "openai",
    label: "OpenAI",
    suggestedBaseUrl: "https://api.openai.com/v1",
    suggestedModel: "gpt-4o-mini",
  },
  {
    id: "alibaba",
    label: "Alibaba Cloud (DashScope)",
    suggestedBaseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    suggestedModel: "qwen-plus",
  },
  {
    id: "glm",
    label: "GLM",
    suggestedBaseUrl: "https://open.bigmodel.cn/api/paas/v4",
    suggestedModel: "glm-4-flash",
  },
  {
    id: "kimi",
    label: "Kimi (Moonshot)",
    suggestedBaseUrl: "https://api.moonshot.cn/v1",
    suggestedModel: "moonshot-v1-8k",
  },
  {
    id: "doubao",
    label: "ByteDance (Ark)",
    suggestedBaseUrl: "https://ark.cn-beijing.volces.com/api/v3",
    suggestedModel: "doubao-lite-32k",
  },
  {
    id: "ark-coding",
    label: "Volcengine Coding Plan",
    suggestedBaseUrl: "https://ark.cn-beijing.volces.com/api/coding/v3",
    suggestedModel: "doubao-seed-2.0-code",
  },
  {
    id: "custom",
    label: "Custom API",
    suggestedBaseUrl: "https://",
    suggestedModel: "",
  },
];

type ModelCenterViewProps = {
  isZh: boolean;
  configs: ModelConfig[];
  profile: ProfileSettings | null;
  onConfigsUpdated: (configs: ModelConfig[]) => void;
  onProfileUpdated: (profile: ProfileSettings) => void;
};

type FormState = {
  id?: string;
  provider: string;
  displayName: string;
  baseUrl: string;
  modelName: string;
  apiKey: string;
  isEnabled: boolean;
};

const initialFormState: FormState = {
  provider: "openai",
  displayName: "",
  baseUrl: providerPresets[0].suggestedBaseUrl,
  modelName: providerPresets[0].suggestedModel,
  apiKey: "",
  isEnabled: true,
};

function maskKey(key: string) {
  if (key.length <= 8) return "********";
  return `${key.slice(0, 4)}...${key.slice(-4)}`;
}

export function ModelCenterView({
  isZh,
  configs,
  profile,
  onConfigsUpdated,
  onProfileUpdated,
}: ModelCenterViewProps) {
  const [form, setForm] = useState<FormState>(initialFormState);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const defaultConfigId = profile?.defaultModelConfigId ?? null;

  const formPreset = useMemo(
    () => providerPresets.find((item) => item.id === form.provider) ?? providerPresets[0],
    [form.provider],
  );

  const handleProviderChange = (val: string) => {
    const preset = providerPresets.find((item) => item.id === val);
    setForm((current) => ({
      ...current,
      provider: val,
      displayName: preset && preset.id !== "custom" ? preset.label : current.displayName,
      baseUrl: preset ? preset.suggestedBaseUrl : current.baseUrl,
      modelName: preset ? preset.suggestedModel : current.modelName,
    }));
  };

  const resetForm = () => {
    setForm({
      provider: formPreset.id,
      displayName: "",
      baseUrl: formPreset.suggestedBaseUrl,
      modelName: formPreset.suggestedModel,
      apiKey: "",
      isEnabled: true,
    });
  };

  const upsert = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    if (!form.baseUrl.trim() || !form.modelName.trim() || !form.apiKey.trim()) {
      setError(
        isZh
          ? "Base URL、模型名和 API Key 为必填项。"
          : "Base URL, model name, and API key are required.",
      );
      return;
    }

    const finalDisplayName = form.displayName.trim() || formPreset.label;

    setSaving(true);
    try {
      const result = await upsertModelConfig({
        id: form.id,
        provider: form.provider.trim(),
        displayName: finalDisplayName,
        baseUrl: form.baseUrl.trim(),
        modelName: form.modelName.trim(),
        apiKey: form.apiKey.trim(),
        isEnabled: form.isEnabled,
      });

      const existingIndex = configs.findIndex((item) => item.id === result.id);
      let nextConfigs = [];
      if (existingIndex >= 0) {
        nextConfigs = configs.map((item) => (item.id === result.id ? result : item));
      } else {
        nextConfigs = [result, ...configs];
      }
      onConfigsUpdated(nextConfigs);

      // Auto set as default if it's the first one
      if (!defaultConfigId && nextConfigs.length === 1) {
        const updatedProfile = await saveProfileSettings({
          defaultModelConfigId: result.id,
          locale: profile?.locale ?? "zh-CN",
        });
        onProfileUpdated(updatedProfile);
      }

      setMessage(isZh ? "模型配置已保存。" : "Model endpoint saved.");
      setTimeout(() => setMessage(null), 3000);
      resetForm();
    } catch (unknownError) {
      setError(String(unknownError));
    } finally {
      setSaving(false);
    }
  };

  const removeConfig = async (id: string) => {
    setError(null);
    setMessage(null);
    setSaving(true);
    try {
      await deleteModelConfig(id);
      const nextConfigs = configs.filter((item) => item.id !== id);
      onConfigsUpdated(nextConfigs);

      if (defaultConfigId === id) {
        const updatedProfile = await saveProfileSettings({
          defaultModelConfigId: null,
          locale: profile?.locale ?? "zh-CN",
        });
        onProfileUpdated(updatedProfile);
      }
      setMessage(isZh ? "模型配置已删除。" : "Model endpoint removed.");
      setTimeout(() => setMessage(null), 3000);
    } catch (unknownError) {
      setError(String(unknownError));
    } finally {
      setSaving(false);
    }
  };

  const setDefault = async (id: string) => {
    setError(null);
    setMessage(null);
    setSaving(true);
    try {
      const updatedProfile = await saveProfileSettings({
        defaultModelConfigId: id,
        locale: profile?.locale ?? "zh-CN",
      });
      onProfileUpdated(updatedProfile);
      setMessage(isZh ? "默认模型已更新。" : "Default model updated.");
      setTimeout(() => setMessage(null), 3000);
    } catch (unknownError) {
      setError(String(unknownError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: 800, margin: "0 auto", display: "flex", flexDirection: "column", gap: 32 }}>
      <section className="panel">
        <div className="form-header-group">
          <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Cpu size={20} className="tag-green tag" style={{ padding: 6, borderRadius: 8 }} />
            {isZh ? "添加 AI 模型" : "Add AI Model"}
          </h3>
          <p style={{ marginTop: 8 }}>
            {isZh
              ? "配置主流厂商或兼容接口，一键填入常用提供商模板，Key 仅保存在本地。"
              : "Configure AI providers or custom endpoints. Keys are stored locally."}
          </p>
        </div>

        <form className="form-group" onSubmit={upsert}>
          <div className="form-grid form-grid-2" style={{ marginBottom: 16 }}>
            <div className="form-group">
              <label>
                <span className="form-control-label">{isZh ? "供应商" : "Provider"}</span>
                <div style={{ background: "var(--bg-panel)", border: "1px solid var(--line-strong)", borderRadius: "var(--radius-md)", display: "flex", padding: 6 }}>
                  <DropdownSelect
                    value={form.provider}
                    onChange={handleProviderChange}
                    options={providerPresets.map(p => ({ value: p.id, label: p.label }))}
                    className="w-full"
                  />
                </div>
              </label>
            </div>
            <div className="form-group">
              <label>
                <span className="form-control-label">{isZh ? "显示名称 (可选)" : "Display Name (Optional)"}</span>
                <input
                  value={form.displayName}
                  onChange={(event) => setForm((current) => ({ ...current, displayName: event.target.value }))}
                  placeholder={formPreset?.label || (isZh ? "自定义名称" : "Custom Name")}
                />
              </label>
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 16 }}>
            <label>
              <span className="form-control-label">API Key <span className="required-star">*</span></span>
              <input
                value={form.apiKey}
                onChange={(event) => setForm((current) => ({ ...current, apiKey: event.target.value }))}
                type="password"
                placeholder="sk-..."
                style={{ fontFamily: "monospace" }}
              />
            </label>
          </div>

          <div className="form-grid form-grid-2" style={{ marginBottom: 16 }}>
            <div className="form-group">
              <label>
                <span className="form-control-label">Base URL <span className="required-star">*</span></span>
                <input
                  value={form.baseUrl}
                  onChange={(event) => setForm((current) => ({ ...current, baseUrl: event.target.value }))}
                  placeholder="https://api.example.com/v1"
                />
              </label>
            </div>
            <div className="form-group">
              <label>
                <span className="form-control-label">{isZh ? "模型名称" : "Model Name"} <span className="required-star">*</span></span>
                <input
                  value={form.modelName}
                  onChange={(event) => setForm((current) => ({ ...current, modelName: event.target.value }))}
                  placeholder="model-id"
                />
              </label>
            </div>
          </div>

          {error && <div className="error-text" style={{ marginBottom: 16 }}>{error}</div>}

          <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 16, marginTop: 24 }}>
            <button type="button" className="btn btn-ghost" disabled={saving} onClick={resetForm}>
              {isZh ? "清空重填" : "Reset"}
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving || !form.apiKey}>
              <Save size={16} />
              {isZh ? "保存配置" : "Save Endpoint"}
            </button>
            {message && <span className="ok-text" style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--ok)", fontSize: "0.9rem", position: "absolute", left: 32 }}><CheckCircle2 size={16} /> {message}</span>}
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="form-header-group">
          <h3>{isZh ? "已配置模型" : "Configured Endpoints"}</h3>
          <p>
            {isZh
              ? `${configs.length} 个本地可用模型。`
              : `${configs.length} local endpoint(s) available.`}
          </p>
        </div>

        {configs.length === 0 ? (
          <div style={{ textAlign: "center", padding: "40px 0", color: "var(--text-muted)" }}>
            <Cpu size={32} style={{ opacity: 0.5, marginBottom: 12 }} />
            <p>{isZh ? "还没有配置任何模型，请在上方添加。" : "No model endpoint yet. Add one above."}</p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {configs.map((item) => (
              <div key={item.id} style={{ border: "1px solid var(--line)", borderRadius: "var(--radius-md)", padding: 16, display: "flex", justifyContent: "space-between", alignItems: "center", background: defaultConfigId === item.id ? "var(--bg-soft)" : "transparent" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                    <h4 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 600, color: "var(--text-primary)" }}>{item.displayName}</h4>
                    {defaultConfigId === item.id && <span className="tag tag-green">{isZh ? "当前默认" : "Default"}</span>}
                  </div>
                  <div style={{ fontSize: "0.85rem", color: "var(--text-secondary)", display: "flex", gap: 16 }}>
                    <span>{item.provider.toUpperCase()}</span>
                    <span>{item.modelName}</span>
                    <span style={{ fontFamily: "monospace", opacity: 0.7 }}>{maskKey(item.apiKey)}</span>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => setDefault(item.id)}
                    disabled={saving || defaultConfigId === item.id}
                    className={`btn ${defaultConfigId === item.id ? "btn-ghost" : "btn-secondary"}`}
                    style={{ padding: "6px 12px", fontSize: "0.85rem" }}
                  >
                    {isZh ? "设为默认" : "Set Default"}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeConfig(item.id)}
                    disabled={saving}
                    className="btn btn-ghost"
                    style={{ padding: "6px 12px", color: "var(--danger)" }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
