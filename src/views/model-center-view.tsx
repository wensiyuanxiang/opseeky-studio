import { FormEvent, useMemo, useState } from "react";
import { Cpu, Languages, Plus, Save, Trash2 } from "lucide-react";

import {
  deleteModelConfig,
  saveProfileSettings,
  upsertModelConfig,
} from "../lib/storage-api";
import type { ModelConfig, ProfileSettings } from "../types/storage";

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
    suggestedModel: "gpt-4.1-mini",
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
    suggestedModel: "glm-4.5",
  },
  {
    id: "kimi",
    label: "Kimi (Moonshot)",
    suggestedBaseUrl: "https://api.moonshot.cn/v1",
    suggestedModel: "moonshot-v1-8k",
  },
  {
    id: "doubao",
    label: "ByteDance (VolcEngine Ark)",
    suggestedBaseUrl: "https://ark.cn-beijing.volces.com/api/v3",
    suggestedModel: "doubao-seed-1-6-250615",
  },
  {
    id: "custom",
    label: "Custom Compatible API",
    suggestedBaseUrl: "",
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
  const currentLocale = profile?.locale?.startsWith("en") ? "en-US" : "zh-CN";

  const formPreset = useMemo(
    () => providerPresets.find((item) => item.id === form.provider) ?? providerPresets[0],
    [form.provider],
  );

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
    if (!form.displayName.trim() || !form.baseUrl.trim() || !form.modelName.trim() || !form.apiKey.trim()) {
      setError(
        isZh
          ? "显示名称、Base URL、模型名和 API Key 为必填项。"
          : "Display name, base URL, model name, and API key are required.",
      );
      return;
    }

    setSaving(true);
    try {
      const result = await upsertModelConfig({
        id: form.id,
        provider: form.provider.trim(),
        displayName: form.displayName.trim(),
        baseUrl: form.baseUrl.trim(),
        modelName: form.modelName.trim(),
        apiKey: form.apiKey.trim(),
        isEnabled: form.isEnabled,
      });

      const existingIndex = configs.findIndex((item) => item.id === result.id);
      const nextConfigs =
        existingIndex >= 0
          ? configs.map((item) => (item.id === result.id ? result : item))
          : [result, ...configs];
      onConfigsUpdated(nextConfigs);
      setMessage(isZh ? "模型配置已保存。" : "Model endpoint saved.");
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
    } catch (unknownError) {
      setError(String(unknownError));
    } finally {
      setSaving(false);
    }
  };

  const switchLocale = async (locale: string) => {
    setError(null);
    setMessage(null);
    setSaving(true);
    try {
      const updatedProfile = await saveProfileSettings({
        defaultModelConfigId: defaultConfigId,
        locale,
      });
      onProfileUpdated(updatedProfile);
      setMessage(locale.startsWith("zh") ? "界面语言已切换为中文。" : "Language switched to English.");
    } catch (unknownError) {
      setError(String(unknownError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="model-center-grid">
      <section className="panel">
        <header className="panel-header">
          <h2>{isZh ? "个人模型中心" : "Personal Model Center"}</h2>
          <p>
            {isZh
              ? "配置主流厂商或任意 OpenAI 兼容接口。Key 仅保存在本地 SQLite。"
              : "Configure major providers or any OpenAI-compatible endpoint. Keys stay in local SQLite."}
          </p>
        </header>

        <form className="settings-form" onSubmit={upsert}>
          <label>
            <span className="label-with-icon">
              <Languages size={14} />
              {isZh ? "界面语言" : "Language"}
            </span>
            <select
              value={currentLocale}
              onChange={(event) => switchLocale(event.target.value)}
              disabled={saving}
            >
              <option value="zh-CN">中文（默认）</option>
              <option value="en-US">English</option>
            </select>
          </label>

          <label>
            {isZh ? "供应商" : "Provider"}
            <select
              value={form.provider}
              onChange={(event) => {
                const value = event.target.value;
                const preset = providerPresets.find((item) => item.id === value);
                setForm((current) => ({
                  ...current,
                  provider: value,
                  baseUrl: preset ? preset.suggestedBaseUrl : current.baseUrl,
                  modelName: preset ? preset.suggestedModel : current.modelName,
                }));
              }}
            >
              {providerPresets.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
          </label>

          <label>
            {isZh ? "显示名称" : "Display Name"}
            <input
              value={form.displayName}
              onChange={(event) => setForm((current) => ({ ...current, displayName: event.target.value }))}
              placeholder={isZh ? "例如：OpenAI 生产环境" : "e.g. OpenAI Production"}
            />
          </label>

          <label>
            Base URL
            <input
              value={form.baseUrl}
              onChange={(event) => setForm((current) => ({ ...current, baseUrl: event.target.value }))}
              placeholder="https://api.example.com/v1"
            />
          </label>

          <label>
            {isZh ? "模型名称" : "Model Name"}
            <input
              value={form.modelName}
              onChange={(event) => setForm((current) => ({ ...current, modelName: event.target.value }))}
              placeholder="model-id"
            />
          </label>

          <label>
            API Key
            <input
              value={form.apiKey}
              onChange={(event) => setForm((current) => ({ ...current, apiKey: event.target.value }))}
              type="password"
              placeholder="sk-..."
            />
          </label>

          <label className="checkbox-line">
            <input
              type="checkbox"
              checked={form.isEnabled}
              onChange={(event) => setForm((current) => ({ ...current, isEnabled: event.target.checked }))}
            />
            <span>{isZh ? "启用该配置" : "Enabled"}</span>
          </label>

          <div className="form-actions">
            <button type="submit" disabled={saving} className="primary">
              <Save size={16} />
              {isZh ? "保存配置" : "Save Endpoint"}
            </button>
            <button type="button" disabled={saving} onClick={resetForm}>
              <Plus size={16} />
              {isZh ? "新建" : "New"}
            </button>
          </div>
          {error ? <p className="error-text">{error}</p> : null}
          {message ? <p className="ok-text">{message}</p> : null}
        </form>
      </section>

      <section className="panel">
        <header className="panel-header">
          <h2>{isZh ? "已配置模型" : "Configured Endpoints"}</h2>
          <p>
            {isZh
              ? `${configs.length} 个接口可用于快速诊断和深入分析。`
              : `${configs.length} endpoint(s) ready for quick and deep analysis workflows.`}
          </p>
        </header>

        {configs.length === 0 ? (
          <div className="empty-state">
            <Cpu size={20} />
            <span>{isZh ? "还没有模型配置，请先新增一个。" : "No model endpoint yet. Add one from the form."}</span>
          </div>
        ) : (
          <ul className="config-list">
            {configs.map((item) => (
              <li key={item.id} className="config-item">
                <div className="config-title-row">
                  <h3>{item.displayName}</h3>
                  {defaultConfigId === item.id ? <span className="tag">{isZh ? "默认" : "Default"}</span> : null}
                </div>
                <p>{item.provider.toUpperCase()} · {item.modelName}</p>
                <p>{item.baseUrl}</p>
                <p>API Key: {maskKey(item.apiKey)}</p>
                <div className="config-actions">
                  <button
                    type="button"
                    onClick={() => setDefault(item.id)}
                    disabled={saving || defaultConfigId === item.id}
                    className="primary"
                  >
                    {isZh ? "设为默认" : "Set as Default"}
                  </button>
                  <button type="button" onClick={() => removeConfig(item.id)} disabled={saving}>
                    <Trash2 size={16} />
                    {isZh ? "删除" : "Remove"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
