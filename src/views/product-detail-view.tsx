import { FormEvent, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BarChart3,
  Flag,
  GitBranchPlus,
  HeartPulse,
  Plus,
  Save,
  Trash2,
  Users,
} from "lucide-react";

import { DropdownSelect } from "../components/dropdown-select";
import { useGlobalChatOptional } from "../contexts/global-chat-context";
import {
  createJourneyEvent,
  createProductHealthSnapshot,
  createRequirementItem,
  deleteRequirementItem,
  getProductItem,
  listIdeaItems,
  listJourneyEvents,
  listOpportunitySessions,
  listProductHealthSnapshots,
  listProjectItems,
  listRequirementItems,
  updateProductItem,
} from "../lib/storage-api";
import type {
  IdeaItem,
  JourneyEvent,
  OpportunitySession,
  ProductHealthSnapshot,
  ProductItem,
  ProjectItem,
  RequirementItem,
} from "../types/storage";

type ProductDetailViewProps = { isZh: boolean };
type ProductTab = "overview" | "chain" | "requirements" | "health";

export function ProductDetailView({ isZh }: ProductDetailViewProps) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const setPageContext = useGlobalChatOptional()?.setPageContext;
  const [tab, setTab] = useState<ProductTab>("overview");
  const [product, setProduct] = useState<ProductItem | null>(null);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [opportunities, setOpportunities] = useState<OpportunitySession[]>([]);
  const [ideas, setIdeas] = useState<IdeaItem[]>([]);
  const [requirements, setRequirements] = useState<RequirementItem[]>([]);
  const [healthSnapshots, setHealthSnapshots] = useState<ProductHealthSnapshot[]>([]);
  const [events, setEvents] = useState<JourneyEvent[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [requirementTitle, setRequirementTitle] = useState("");
  const [requirementPriority, setRequirementPriority] = useState("medium");
  const [requirementStatus, setRequirementStatus] = useState("backlog");
  const [requirementMvp, setRequirementMvp] = useState("true");

  const [healthSummary, setHealthSummary] = useState("");
  const [healthScore, setHealthScore] = useState("60");

  useEffect(() => {
    if (!id) return;
    void Promise.all([
      getProductItem(id),
      listProjectItems(),
      listOpportunitySessions(),
      listIdeaItems(),
      listRequirementItems(id),
      listProductHealthSnapshots(id),
      listJourneyEvents(undefined, undefined, id),
    ])
      .then(([productRow, projectRows, opportunityRows, ideaRows, requirementRows, healthRows, eventRows]) => {
        if (!productRow) {
          navigate("/products", { replace: true });
          return;
        }
        setProduct(productRow);
        setProjects(projectRows);
        setOpportunities(opportunityRows);
        setIdeas(ideaRows);
        setRequirements(requirementRows);
        setHealthSnapshots(healthRows);
        setEvents(eventRows);
      })
      .catch((err) => setError(String(err)));
  }, [id, navigate]);

  useEffect(() => {
    if (!product) return;
    setPageContext?.({
      topic: "product_detail",
      topicLabelZh: product.title,
      topicLabelEn: product.title,
      summary: isZh
        ? `产品详情，当前 ${product.launchStage} 阶段，健康状态 ${product.healthStatus}。`
        : `Product detail. ${product.launchStage} stage, health ${product.healthStatus}.`,
      personas: [],
    });
  }, [isZh, product, setPageContext]);

  const sourceProject = projects.find((item) => item.id === product?.sourceProjectId) ?? null;
  const sourceOpportunity = opportunities.find((item) => item.id === sourceProject?.sourceOpportunityId) ?? null;
  const sourceIdea = ideas.find((item) => item.id === sourceOpportunity?.sourceIdeaId) ?? null;
  const latestHealth = healthSnapshots[0] ?? null;

  const requirementStats = useMemo(() => {
    return {
      total: requirements.length,
      active: requirements.filter((item) => item.requirementStatus !== "done" && item.requirementStatus !== "rejected").length,
      mvp: requirements.filter((item) => item.mvpRelated).length,
    };
  }, [requirements]);

  const chainItems = [
    sourceIdea ? { label: isZh ? "想法" : "Idea", title: sourceIdea.title, description: sourceIdea.rawDescription } : null,
    sourceOpportunity ? { label: isZh ? "机会" : "Opportunity", title: sourceOpportunity.title, description: sourceOpportunity.rawProblem || sourceOpportunity.rawDescription } : null,
    sourceProject ? { label: isZh ? "项目" : "Project", title: sourceProject.title, description: sourceProject.summary } : null,
    product ? { label: isZh ? "产品" : "Product", title: product.title, description: product.valueProposition } : null,
  ].filter(Boolean) as Array<{ label: string; title: string; description: string }>;

  const handleSaveProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!product) return;
    const formData = new FormData(event.currentTarget);
    try {
      const updated = await updateProductItem({
        id: product.id,
        title: String(formData.get("title") || ""),
        version: String(formData.get("version") || ""),
        productStatus: String(formData.get("productStatus") || ""),
        launchStage: String(formData.get("launchStage") || ""),
        targetUser: String(formData.get("targetUser") || ""),
        valueProposition: String(formData.get("valueProposition") || ""),
        distributionChannel: String(formData.get("distributionChannel") || ""),
        currentUsers: Number(formData.get("currentUsers") || 0),
        currentRevenue: Number(formData.get("currentRevenue") || 0),
        healthStatus: String(formData.get("healthStatus") || ""),
        healthSummary: String(formData.get("healthSummary") || ""),
        recentStatusSummary: String(formData.get("recentStatusSummary") || ""),
      });
      setProduct(updated);
      await createJourneyEvent({
        entityType: "product",
        entityId: updated.id,
        productId: updated.id,
        eventType: "product_updated",
        eventTitle: isZh ? "产品档案已更新" : "Product profile updated",
        eventSummary: updated.recentStatusSummary,
        toStatus: updated.productStatus,
      });
    } catch (err) {
      setError(String(err));
    }
  };

  const handleCreateRequirement = async (event: FormEvent) => {
    event.preventDefault();
    if (!product || !requirementTitle.trim()) return;
    try {
      const created = await createRequirementItem({
        title: requirementTitle.trim(),
        productId: product.id,
        projectId: sourceProject?.id ?? null,
        priority: requirementPriority,
        requirementStatus,
        mvpRelated: requirementMvp === "true",
        summary: "",
      });
      setRequirements((curr) => [created, ...curr]);
      setRequirementTitle("");
      setRequirementPriority("medium");
      setRequirementStatus("backlog");
      setRequirementMvp("true");
    } catch (err) {
      setError(String(err));
    }
  };

  const handleDeleteRequirement = async (requirementId: string) => {
    try {
      await deleteRequirementItem(requirementId);
      setRequirements((curr) => curr.filter((item) => item.id !== requirementId));
    } catch (err) {
      setError(String(err));
    }
  };

  const handleCreateHealthSnapshot = async (event: FormEvent) => {
    event.preventDefault();
    if (!product) return;
    const score = Number(healthScore) || 60;
    try {
      const created = await createProductHealthSnapshot({
        productId: product.id,
        overallHealthScore: score,
        stageHealth: score,
        mvpHealth: score,
        deliveryHealth: score,
        feedbackHealth: score,
        growthHealth: score,
        businessHealth: score,
        summary: healthSummary.trim(),
      });
      setHealthSnapshots((curr) => [created, ...curr]);
      setHealthSummary("");
      setHealthScore("60");
    } catch (err) {
      setError(String(err));
    }
  };

  if (!product) {
    return (
      <div className="workspace-stack">
        <div className="panel"><p>{error || (isZh ? "正在加载产品..." : "Loading product...")}</p></div>
      </div>
    );
  }

  return (
    <div className="workspace-stack project-detail-stack">
      <div className="project-detail-hero">
        <button className="ghost-btn" onClick={() => navigate("/products")}>
          <ArrowLeft size={16} /> {isZh ? "返回产品列表" : "Back"}
        </button>
        <div className="project-detail-actions">
          <span className="tag tag-gray">{product.launchStage}</span>
          <span className="tag tag-gray">{product.healthStatus}</span>
        </div>
      </div>

      <div className="panel product-header-panel">
        <div className="panel-header">
          <h2>{product.title}</h2>
          <p>{isZh ? "产品层关注目标用户、价值主张、收益、健康状态和持续运营。" : "Products focus on users, value proposition, revenue, health, and sustained operation."}</p>
        </div>
        <div className="metric-grid">
          <div className="metric-tile">
            <span>{isZh ? "当前用户" : "Users"}</span>
            <strong><Users size={14} /> {product.currentUsers}</strong>
          </div>
          <div className="metric-tile">
            <span>{isZh ? "当前收益" : "Revenue"}</span>
            <strong>{product.currentRevenue}</strong>
          </div>
          <div className="metric-tile">
            <span>{isZh ? "健康度" : "Health"}</span>
            <strong><HeartPulse size={14} /> {latestHealth?.overallHealthScore ?? product.healthScore ?? "--"}</strong>
          </div>
          <div className="metric-tile">
            <span>{isZh ? "需求数" : "Requirements"}</span>
            <strong><Flag size={14} /> {requirementStats.total}</strong>
          </div>
        </div>
      </div>

      <div className="detail-tab-strip">
        {([
          ["overview", isZh ? "概览" : "Overview"],
          ["chain", isZh ? "链路" : "Chain"],
          ["requirements", isZh ? "需求" : "Requirements"],
          ["health", isZh ? "健康与记录" : "Health & Logs"],
        ] as Array<[ProductTab, string]>).map(([value, label]) => (
          <button key={value} className={`detail-tab ${tab === value ? "is-active" : ""}`} onClick={() => setTab(value)}>
            {label}
          </button>
        ))}
      </div>

      {tab === "overview" ? (
        <div className="panel">
          <form className="form-group" onSubmit={handleSaveProduct}>
            <div className="form-grid form-grid-3">
              <label>
                <span className="form-control-label">{isZh ? "产品标题" : "Product Title"}</span>
                <input name="title" defaultValue={product.title} />
              </label>
              <label>
                <span className="form-control-label">{isZh ? "版本" : "Version"}</span>
                <input name="version" defaultValue={product.version} />
              </label>
              <label>
                <span className="form-control-label">{isZh ? "健康状态" : "Health Status"}</span>
                <select name="healthStatus" defaultValue={product.healthStatus}>
                  <option value="healthy">{isZh ? "健康" : "Healthy"}</option>
                  <option value="watch">{isZh ? "需关注" : "Watch"}</option>
                  <option value="risk">{isZh ? "风险" : "Risk"}</option>
                </select>
              </label>
            </div>
            <div className="form-grid form-grid-3">
              <label>
                <span className="form-control-label">{isZh ? "产品状态" : "Product Status"}</span>
                <select name="productStatus" defaultValue={product.productStatus}>
                  <option value="incubating">{isZh ? "孵化中" : "Incubating"}</option>
                  <option value="beta">Beta</option>
                  <option value="launched">{isZh ? "已上线" : "Launched"}</option>
                  <option value="growing">{isZh ? "增长中" : "Growing"}</option>
                </select>
              </label>
              <label>
                <span className="form-control-label">{isZh ? "发布阶段" : "Launch Stage"}</span>
                <select name="launchStage" defaultValue={product.launchStage}>
                  <option value="mvp">MVP</option>
                  <option value="pilot">{isZh ? "试点" : "Pilot"}</option>
                  <option value="public">{isZh ? "公开" : "Public"}</option>
                </select>
              </label>
              <label>
                <span className="form-control-label">{isZh ? "分发渠道" : "Distribution Channel"}</span>
                <input name="distributionChannel" defaultValue={product.distributionChannel} />
              </label>
            </div>
            <div className="form-grid form-grid-2">
              <label>
                <span className="form-control-label">{isZh ? "目标用户" : "Target User"}</span>
                <textarea name="targetUser" rows={3} defaultValue={product.targetUser} />
              </label>
              <label>
                <span className="form-control-label">{isZh ? "价值主张" : "Value Proposition"}</span>
                <textarea name="valueProposition" rows={3} defaultValue={product.valueProposition} />
              </label>
            </div>
            <div className="form-grid form-grid-2">
              <label>
                <span className="form-control-label">{isZh ? "当前用户数" : "Current Users"}</span>
                <input type="number" name="currentUsers" defaultValue={product.currentUsers} />
              </label>
              <label>
                <span className="form-control-label">{isZh ? "当前收益" : "Current Revenue"}</span>
                <input type="number" name="currentRevenue" defaultValue={product.currentRevenue} />
              </label>
            </div>
            <div className="form-grid form-grid-2">
              <label>
                <span className="form-control-label">{isZh ? "健康摘要" : "Health Summary"}</span>
                <textarea name="healthSummary" rows={3} defaultValue={product.healthSummary} />
              </label>
              <label>
                <span className="form-control-label">{isZh ? "近期状态" : "Recent Status"}</span>
                <textarea name="recentStatusSummary" rows={3} defaultValue={product.recentStatusSummary} />
              </label>
            </div>
            <div className="form-actions-end">
              <button type="submit" className="btn btn-primary">
                <Save size={16} />
                {isZh ? "保存产品概览" : "Save"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {tab === "chain" ? (
        <div className="panel">
          <div className="panel-header">
            <h2>{isZh ? "完整链路" : "Lifecycle Chain"}</h2>
            <p>{isZh ? "从想法到机会到项目再到产品，帮助你查看这个产品是如何迭代出来的。" : "See how this product evolved from idea to opportunity to project to product."}</p>
          </div>
          <div className="chain-flow">
            {chainItems.map((item, index) => (
              <div key={`${item.label}-${index}`} className="chain-step-card">
                <span className="tag tag-gray">{item.label}</span>
                <h3>{item.title}</h3>
                <p>{item.description || (isZh ? "暂无补充信息。" : "No details yet.")}</p>
                {index < chainItems.length - 1 ? <GitBranchPlus size={18} className="chain-step-arrow" /> : null}
              </div>
            ))}
          </div>
          <div className="timeline-list">
            {events.slice(0, 8).map((item) => (
              <div key={item.id} className="timeline-item">
                <div>
                  <strong>{item.eventTitle}</strong>
                  <small>{item.createdAt}</small>
                </div>
                <span className="tag tag-gray">{item.eventType}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {tab === "requirements" ? (
        <div className="product-detail-grid">
          <div className="panel">
            <div className="panel-header">
              <h2>{isZh ? "产品需求池" : "Requirement Pool"}</h2>
              <p>{isZh ? "需求面向产品演进，不等同于项目任务。" : "Requirements guide product evolution and are not the same as project tasks."}</p>
            </div>
            <form className="task-inline-form" onSubmit={handleCreateRequirement}>
              <input value={requirementTitle} onChange={(e) => setRequirementTitle(e.target.value)} placeholder={isZh ? "新增需求标题" : "New requirement"} />
              <DropdownSelect value={requirementPriority} onChange={setRequirementPriority} options={[
                { value: "high", label: isZh ? "高优先" : "High" },
                { value: "medium", label: isZh ? "中优先" : "Medium" },
                { value: "low", label: isZh ? "低优先" : "Low" },
              ]} />
              <DropdownSelect value={requirementStatus} onChange={setRequirementStatus} options={[
                { value: "backlog", label: isZh ? "待评估" : "Backlog" },
                { value: "confirmed", label: isZh ? "已确认" : "Confirmed" },
                { value: "building", label: isZh ? "开发中" : "Building" },
                { value: "done", label: isZh ? "已完成" : "Done" },
              ]} />
              <DropdownSelect value={requirementMvp} onChange={setRequirementMvp} options={[
                { value: "true", label: isZh ? "MVP 相关" : "MVP" },
                { value: "false", label: isZh ? "后续迭代" : "Later" },
              ]} />
              <button className="btn btn-primary" type="submit"><Plus size={16} /></button>
            </form>
            <div className="timeline-list">
              {requirements.map((item) => (
                <div key={item.id} className="timeline-item">
                  <div>
                    <strong>{item.title}</strong>
                    <small>{item.priority} · {item.requirementStatus}</small>
                  </div>
                  <button className="icon-btn danger" onClick={() => void handleDeleteRequirement(item.id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
          <div className="stack-side-panel">
            <div className="panel">
              <div className="panel-header">
                <h2>{isZh ? "需求概览" : "Requirement Summary"}</h2>
              </div>
              <div className="metric-grid compact">
                <div className="metric-tile">
                  <span>{isZh ? "总数" : "Total"}</span>
                  <strong>{requirementStats.total}</strong>
                </div>
                <div className="metric-tile">
                  <span>{isZh ? "活跃" : "Active"}</span>
                  <strong>{requirementStats.active}</strong>
                </div>
                <div className="metric-tile">
                  <span>{isZh ? "MVP 相关" : "MVP"}</span>
                  <strong>{requirementStats.mvp}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {tab === "health" ? (
        <div className="product-detail-grid">
          <div className="panel">
            <div className="panel-header">
              <h2>{isZh ? "产品健康与近期状态" : "Product Health & Status"}</h2>
            </div>
            <form className="task-inline-form" onSubmit={handleCreateHealthSnapshot}>
              <input value={healthSummary} onChange={(e) => setHealthSummary(e.target.value)} placeholder={isZh ? "新增一条健康状态记录" : "Add a health note"} />
              <input type="number" min={0} max={100} value={healthScore} onChange={(e) => setHealthScore(e.target.value)} />
              <button className="btn btn-primary" type="submit"><Plus size={16} /></button>
            </form>
            <div className="timeline-list">
              {healthSnapshots.map((item) => (
                <div key={item.id} className="timeline-item">
                  <div>
                    <strong>{item.summary || (isZh ? "健康快照" : "Health Snapshot")}</strong>
                    <small>{item.snapshotDate}</small>
                  </div>
                  <span className="tag tag-gray">{item.overallHealthScore}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="stack-side-panel">
            <div className="panel">
              <div className="panel-header">
                <h2>{isZh ? "最近记录" : "Recent Logs"}</h2>
              </div>
              <div className="timeline-list">
                {events.slice(0, 8).map((item) => (
                  <div key={item.id} className="timeline-item">
                    <div>
                      <strong>{item.eventTitle}</strong>
                      <small>{item.createdAt}</small>
                    </div>
                    <BarChart3 size={16} />
                  </div>
                ))}
              </div>
            </div>
            <div className="panel">
              <div className="panel-header">
                <h2>{isZh ? "当前切面" : "Current Slice"}</h2>
              </div>
              <div className="status-list">
                <div className="status-item">
                  <div><strong>{isZh ? "目标用户" : "Target User"}</strong></div>
                  <span>{product.targetUser || "--"}</span>
                </div>
                <div className="status-item">
                  <div><strong>{isZh ? "产品定位" : "Positioning"}</strong></div>
                  <span>{product.valueProposition || "--"}</span>
                </div>
                <div className="status-item">
                  <div><strong>{isZh ? "近期状态" : "Recent Status"}</strong></div>
                  <span>{product.recentStatusSummary || "--"}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {error ? <div className="error-text">{error}</div> : null}
    </div>
  );
}
