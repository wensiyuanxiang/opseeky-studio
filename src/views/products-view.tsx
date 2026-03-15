import { FormEvent, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Activity, Boxes, Plus, Search, Sparkles, Trash2, Users } from "lucide-react";

import { DropdownSelect } from "../components/dropdown-select";
import { previewFeatureConfig } from "../data/preview-config";
import { useGlobalChatOptional } from "../contexts/global-chat-context";
import {
  createJourneyEvent,
  createJourneyLink,
  createProductHealthSnapshot,
  createProductItem,
  deleteProductItem,
  listProductHealthSnapshots,
  listProductItems,
  listProjectItems,
} from "../lib/storage-api";
import type { ProductHealthSnapshot, ProductItem, ProjectItem } from "../types/storage";

type ProductsViewProps = { isZh: boolean };

export function ProductsView({ isZh }: ProductsViewProps) {
  const navigate = useNavigate();
  const setPageContext = useGlobalChatOptional()?.setPageContext;
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [healthSnapshots, setHealthSnapshots] = useState<ProductHealthSnapshot[]>([]);
  const [searchKw, setSearchKw] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [sourceProjectId, setSourceProjectId] = useState("");
  const [targetUser, setTargetUser] = useState("");
  const [valueProposition, setValueProposition] = useState("");
  const [productStatus, setProductStatus] = useState("incubating");
  const [launchStage, setLaunchStage] = useState("mvp");
  const [healthStatus, setHealthStatus] = useState("watch");

  useEffect(() => {
    void Promise.all([listProductItems(), listProjectItems(), listProductHealthSnapshots(undefined)])
      .then(([productRows, projectRows, healthRows]) => {
        setProducts(productRows);
        setProjects(projectRows);
        setHealthSnapshots(healthRows);
      })
      .catch((err) => setError(String(err)));
  }, []);

  useEffect(() => {
    setPageContext?.({
      topic: "products_list",
      topicLabelZh: "产品",
      topicLabelEn: "Products",
      summary: isZh
        ? "用户正在查看产品预览，可讨论定位、目标用户、健康状态、需求和运营回合。"
        : "User is managing product previews and can discuss positioning, users, health, requirements, and operation cycles.",
      personas: [],
    });
  }, [isZh, setPageContext]);

  const reachedLimit = products.length >= previewFeatureConfig.products.maxCount;

  const productCards = useMemo(() => {
    return products.filter((item) => {
      if (!searchKw.trim()) return true;
      const kw = searchKw.toLowerCase();
      return [
        item.title,
        item.targetUser,
        item.valueProposition,
        item.healthSummary,
      ].join(" ").toLowerCase().includes(kw);
    }).map((item) => ({
      ...item,
      latestHealth: healthSnapshots.find((snapshot) => snapshot.productId === item.id),
    }));
  }, [healthSnapshots, products, searchKw]);

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim() || reachedLimit) return;
    try {
      const created = await createProductItem({
        title: title.trim(),
        sourceProjectId: sourceProjectId || null,
        targetUser: targetUser.trim(),
        valueProposition: valueProposition.trim(),
        productStatus,
        launchStage,
        healthStatus,
        healthSummary: isZh ? "待补充产品健康分析" : "Health summary pending",
      });
      await Promise.all([
        createProductHealthSnapshot({
          productId: created.id,
          overallHealthScore: 60,
          summary: isZh ? "初始化健康快照" : "Initial health snapshot",
          stageHealth: 60,
          mvpHealth: 60,
          deliveryHealth: 60,
          feedbackHealth: 60,
          growthHealth: 60,
          businessHealth: 60,
        }),
        sourceProjectId
          ? createJourneyLink({
              fromType: "project",
              fromId: sourceProjectId,
              toType: "product",
              toId: created.id,
              relationType: "promoted_to_product",
            })
          : Promise.resolve(null),
        createJourneyEvent({
          entityType: "product",
          entityId: created.id,
          productId: created.id,
          eventType: "product_initialized",
          eventTitle: isZh ? "产品档案已创建" : "Product profile created",
          eventSummary: created.valueProposition,
          toStatus: created.productStatus,
        }),
      ]);
      setProducts((curr) => [created, ...curr]);
      const latestHealth = await listProductHealthSnapshots(created.id);
      setHealthSnapshots((curr) => [...latestHealth, ...curr]);
      setTitle("");
      setSourceProjectId("");
      setTargetUser("");
      setValueProposition("");
      setProductStatus("incubating");
      setLaunchStage("mvp");
      setHealthStatus("watch");
      setShowCreate(false);
      navigate(`/products/${created.id}`);
    } catch (err) {
      setError(String(err));
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(isZh ? "确定删除这个产品预览吗？" : "Delete this preview product?")) return;
    try {
      await deleteProductItem(id);
      setProducts((curr) => curr.filter((item) => item.id !== id));
    } catch (err) {
      setError(String(err));
    }
  };

  return (
    <div className="workspace-stack">
      <div className="glass-header">
        <div>
          <h2><Boxes size={22} className="tag tag-gray" style={{ padding: 8, borderRadius: 12 }} /> {isZh ? "产品预览看板" : "Product Preview Board"}</h2>
          <p>{isZh ? "从产品维度查看定位、用户、收益、健康状态与生命周期链路。" : "Track positioning, users, revenue, health, and lifecycle from the product perspective."}</p>
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <div className="search-wrap">
            <Search size={16} />
            <input value={searchKw} onChange={(e) => setSearchKw(e.target.value)} placeholder={isZh ? "搜索产品..." : "Search products..."} />
          </div>
          <button className="btn btn-primary" onClick={() => setShowCreate((value) => !value)} disabled={reachedLimit}>
            <Plus size={16} />
            {isZh ? "新建产品" : "New Product"}
          </button>
        </div>
      </div>

      <div className="panel preview-banner">
        <div>
          <strong>{isZh ? "预览功能" : "Preview feature"}</strong>
          <p>{isZh ? `当前版本最多创建 ${previewFeatureConfig.products.maxCount} 个产品，用于体验产品看板、需求和健康数据。` : `You can create up to ${previewFeatureConfig.products.maxCount} products in preview mode.`}</p>
        </div>
        <span className="tag tag-gray">{products.length}/{previewFeatureConfig.products.maxCount}</span>
      </div>

      {showCreate ? (
        <div className="panel">
          <div className="panel-header">
            <h2>{isZh ? "新建产品档案" : "New Product"}</h2>
            <p>{isZh ? "产品层以定位、用户、收益和健康状态为核心。" : "Products focus on positioning, users, revenue, and health."}</p>
          </div>
          <form className="form-group" onSubmit={handleCreate}>
            <div className="form-grid form-grid-2">
              <label>
                <span className="form-control-label">{isZh ? "产品标题" : "Product Title"}</span>
                <input value={title} onChange={(e) => setTitle(e.target.value)} />
              </label>
              <label>
                <span className="form-control-label">{isZh ? "来源项目" : "Source Project"}</span>
                <DropdownSelect
                  value={sourceProjectId}
                  onChange={setSourceProjectId}
                  options={[
                    { value: "", label: isZh ? "暂不关联" : "No link yet" },
                    ...projects.map((item) => ({ value: item.id, label: item.title })),
                  ]}
                />
              </label>
            </div>
            <div className="form-grid form-grid-2">
              <label>
                <span className="form-control-label">{isZh ? "目标用户" : "Target User"}</span>
                <input value={targetUser} onChange={(e) => setTargetUser(e.target.value)} />
              </label>
              <label>
                <span className="form-control-label">{isZh ? "价值主张" : "Value Proposition"}</span>
                <input value={valueProposition} onChange={(e) => setValueProposition(e.target.value)} />
              </label>
            </div>
            <div className="form-grid form-grid-3">
              <label>
                <span className="form-control-label">{isZh ? "产品状态" : "Product Status"}</span>
                <DropdownSelect value={productStatus} onChange={setProductStatus} options={[
                  { value: "incubating", label: isZh ? "孵化中" : "Incubating" },
                  { value: "beta", label: "Beta" },
                  { value: "launched", label: isZh ? "已上线" : "Launched" },
                  { value: "growing", label: isZh ? "增长中" : "Growing" },
                ]} />
              </label>
              <label>
                <span className="form-control-label">{isZh ? "发布阶段" : "Launch Stage"}</span>
                <DropdownSelect value={launchStage} onChange={setLaunchStage} options={[
                  { value: "mvp", label: "MVP" },
                  { value: "pilot", label: isZh ? "试点" : "Pilot" },
                  { value: "public", label: isZh ? "公开" : "Public" },
                ]} />
              </label>
              <label>
                <span className="form-control-label">{isZh ? "健康状态" : "Health Status"}</span>
                <DropdownSelect value={healthStatus} onChange={setHealthStatus} options={[
                  { value: "healthy", label: isZh ? "健康" : "Healthy" },
                  { value: "watch", label: isZh ? "需关注" : "Watch" },
                  { value: "risk", label: isZh ? "风险" : "Risk" },
                ]} />
              </label>
            </div>
            <div className="form-actions-end">
              <button type="button" className="btn btn-ghost" onClick={() => setShowCreate(false)}>{isZh ? "取消" : "Cancel"}</button>
              <button type="submit" className="btn btn-primary" disabled={!title.trim() || reachedLimit}>
                <Sparkles size={16} />
                {isZh ? "创建产品" : "Create Product"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {error ? <div className="error-text">{error}</div> : null}

      <div className="card-grid">
        {productCards.map((item) => (
          <article key={item.id} className="card">
            <div className="card-head">
              <div>
                <h3>{item.title}</h3>
                <div className="card-foot">
                  <span className="tag tag-gray">{item.launchStage}</span>
                  <span className="tag tag-gray">{item.healthStatus}</span>
                </div>
              </div>
              <button className="icon-btn danger" onClick={() => handleDelete(item.id)}>
                <Trash2 size={14} />
              </button>
            </div>
            <p className="card-body">{item.valueProposition || (isZh ? "暂无定位说明。" : "No positioning summary yet.")}</p>
            <div className="metric-grid compact">
              <div className="metric-tile">
                <span>{isZh ? "当前用户" : "Users"}</span>
                <strong><Users size={14} /> {item.currentUsers}</strong>
              </div>
              <div className="metric-tile">
                <span>{isZh ? "月收益" : "Revenue"}</span>
                <strong>{item.currentRevenue}</strong>
              </div>
              <div className="metric-tile">
                <span>{isZh ? "健康分" : "Health"}</span>
                <strong><Activity size={14} /> {item.latestHealth?.overallHealthScore ?? item.healthScore ?? "--"}</strong>
              </div>
            </div>
            <div className="card-actions card-actions-start">
              <button className="btn btn-secondary" onClick={() => navigate(`/products/${item.id}`)}>
                {isZh ? "查看产品详情" : "Open"}
              </button>
            </div>
          </article>
        ))}
        {!productCards.length ? (
          <div className="empty-list" style={{ gridColumn: "1 / -1" }}>
            {isZh ? "还没有产品预览。可以从项目升级，也可以直接新建。" : "No products yet. Promote one from projects or create a new product."}
          </div>
        ) : null}
      </div>
    </div>
  );
}

