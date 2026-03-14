import { useState, useEffect } from "react";
import { User, Cpu, Sparkles, Save, CheckCircle2 } from "lucide-react";
import { ModelCenterView } from "./model-center-view";
import type { ModelConfig, ProfileSettings } from "../types/storage";

type SettingsViewProps = {
    isZh: boolean;
    configs: ModelConfig[];
    profile: ProfileSettings | null;
    onConfigsUpdated: (configs: ModelConfig[]) => void;
    onProfileUpdated: (profile: ProfileSettings) => void;
};

export function SettingsView(props: SettingsViewProps) {
    const [activeTab, setActiveTab] = useState<"model" | "profile">("profile");

    return (
        <div className="immersive-workspace" style={{ maxWidth: 1000, margin: "0 auto", width: "100%" }}>
            <div className="glass-header" style={{ marginBottom: 24, paddingBottom: 16, borderBottom: "1px solid var(--line)" }}>
                <h2>{props.isZh ? "个人设置" : "Settings"}</h2>
                <div style={{ display: "flex", gap: 12 }}>
                    <button
                        className={`btn ${activeTab === "profile" ? "btn-primary" : "btn-ghost"}`}
                        onClick={() => setActiveTab("profile")}
                    >
                        <User size={16} /> {props.isZh ? "个人背景 & 偏好" : "Profile & Preferences"}
                    </button>
                    <button
                        className={`btn ${activeTab === "model" ? "btn-primary" : "btn-ghost"}`}
                        onClick={() => setActiveTab("model")}
                    >
                        <Cpu size={16} /> {props.isZh ? "模型配置" : "AI Models"}
                    </button>
                </div>
            </div>

            <div>
                {activeTab === "model" && <ModelCenterView {...props} />}
                {activeTab === "profile" && <PersonalBackgroundView isZh={props.isZh} />}
            </div>
        </div>
    );
}

function PersonalBackgroundView({ isZh }: { isZh: boolean }) {
    const [background, setBackground] = useState("");
    const [strength, setStrength] = useState("");
    const [preference, setPreference] = useState("");
    const [saved, setSaved] = useState(false);

    useEffect(() => {
        try {
            const stored = localStorage.getItem("opseeky_user_profile");
            if (stored) {
                const parsed = JSON.parse(stored);
                setBackground(parsed.background || "");
                setStrength(parsed.strength || "");
                setPreference(parsed.preference || "");
            }
        } catch (e) { }
    }, []);

    const handleSave = () => {
        localStorage.setItem("opseeky_user_profile", JSON.stringify({ background, strength, preference }));
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
    };

    return (
        <div className="panel" style={{ maxWidth: 800, margin: "0 auto" }}>
            <div className="form-header-group" style={{ marginBottom: 32 }}>
                <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}><Sparkles size={20} className="tag-blue tag" style={{ padding: 6, borderRadius: 8 }} /> {isZh ? "基础采访与探索" : "Personal Exploration"}</h3>
                <p style={{ marginTop: 8 }}>{isZh ? "在这里填写你的背景信息和喜好，AI 会在未来聊天时把你当成老朋友，给出更符合你的建议。" : "Help AI understand your background and preferences for better decision making."}</p>
            </div>

            <div className="form-group" style={{ marginBottom: 24 }}>
                <label>
                    <span className="form-control-label">{isZh ? "职业背景 & 当前状态" : "Career Background"}</span>
                    <span className="form-control-hint">{isZh ? "你平时主要做什么？当前是摸鱼找方向，还是全职想变现？" : "What do you do? Are you full-time exploring?"}</span>
                    <textarea
                        placeholder={isZh ? "例如：我是一名前端开发，业余时间想做些小工具变现..." : "e.g. I am a frontend developer looking to monetize side projects..."}
                        value={background}
                        onChange={e => setBackground(e.target.value)}
                        rows={4}
                    />
                </label>
            </div>

            <div className="form-group" style={{ marginBottom: 24 }}>
                <label>
                    <span className="form-control-label">{isZh ? "核心能力 & 资源" : "Strengths & Resources"}</span>
                    <span className="form-control-hint">{isZh ? "你最擅长什么环节（比如写码、设计、拍小红书）？有什么独特的人脉资源？" : "What are your unfair advantages?"}</span>
                    <textarea
                        placeholder={isZh ? "例如：我能自己写全栈，但是特别不擅长做UI设计和拉群运营..." : "e.g. Can code fullstack but bad at UI design..."}
                        value={strength}
                        onChange={e => setStrength(e.target.value)}
                        rows={4}
                    />
                </label>
            </div>

            <div className="form-group" style={{ marginBottom: 24 }}>
                <label>
                    <span className="form-control-label">{isZh ? "偏好风格 & 底线" : "Preferences & Red Lines"}</span>
                    <span className="form-control-hint">{isZh ? "倾向赚快钱还是做长期品牌？最讨厌做哪些事？做事情有什么底线？" : "Short-term cash vs long-term brand? What do you hate doing?"}</span>
                    <textarea
                        placeholder={isZh ? "例如：只想做自己开心的事，不碰自己不用的东西。不想每天花太多时间去引流。" : "e.g. Only doing things I enjoy. Won't spend all day doing sales."}
                        value={preference}
                        onChange={e => setPreference(e.target.value)}
                        rows={4}
                    />
                </label>
            </div>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 16, marginTop: 32 }}>
                {saved && <span className="ok-text" style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--ok)", fontSize: "0.9rem" }}><CheckCircle2 size={16} /> {isZh ? "保存成功" : "Saved successfully"}</span>}
                <button className="btn btn-primary" onClick={handleSave}>
                    <Save size={16} /> {isZh ? "更新个人档案" : "Save Profile"}
                </button>
            </div>
        </div>
    );
}
