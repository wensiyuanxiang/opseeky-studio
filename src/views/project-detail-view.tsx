import { FormEvent, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Boxes,
  CheckCircle2,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";

import { previewFeatureConfig } from "../data/preview-config";
import { DropdownSelect } from "../components/dropdown-select";
import { useGlobalChatOptional } from "../contexts/global-chat-context";
import {
  createJourneyEvent,
  createJourneyLink,
  createProductItem,
  createProjectMilestone,
  createProjectTask,
  deleteProjectMilestone,
  deleteProjectTask,
  getProjectItem,
  listJourneyEvents,
  listOpportunitySessions,
  listProductItems,
  listProjectMilestones,
  listProjectTasks,
  updateProjectItem,
  updateProjectTask,
} from "../lib/storage-api";
import type { JourneyEvent, OpportunitySession, ProductItem, ProjectItem, ProjectMilestone, ProjectTask } from "../types/storage";

type ProjectDetailViewProps = { isZh: boolean };

const BOARD_COLUMNS = ["todo", "design", "building", "testing", "done", "validated"];

export function ProjectDetailView({ isZh }: ProjectDetailViewProps) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const setPageContext = useGlobalChatOptional()?.setPageContext;
  const [project, setProject] = useState<ProjectItem | null>(null);
  const [tasks, setTasks] = useState<ProjectTask[]>([]);
  const [milestones, setMilestones] = useState<ProjectMilestone[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [opportunities, setOpportunities] = useState<OpportunitySession[]>([]);
  const [events, setEvents] = useState<JourneyEvent[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [taskTitle, setTaskTitle] = useState("");
  const [taskColumn, setTaskColumn] = useState("todo");
  const [taskCategory, setTaskCategory] = useState("feature");
  const [taskMvp, setTaskMvp] = useState("true");

  const [milestoneTitle, setMilestoneTitle] = useState("");
  const [milestoneDate, setMilestoneDate] = useState("");

  useEffect(() => {
    if (!id) return;
    void Promise.all([
      getProjectItem(id),
      listProjectTasks(id),
      listProjectMilestones(id),
      listProductItems(),
      listOpportunitySessions(),
      listJourneyEvents("project", id, undefined),
    ])
      .then(([projectRow, taskRows, milestoneRows, productRows, opportunityRows, eventRows]) => {
        if (!projectRow) {
          navigate("/projects", { replace: true });
          return;
        }
        setProject(projectRow);
        setTasks(taskRows);
        setMilestones(milestoneRows);
        setProducts(productRows);
        setOpportunities(opportunityRows);
        setEvents(eventRows);
      })
      .catch((err) => setError(String(err)));
  }, [id, navigate]);

  useEffect(() => {
    if (!project) return;
    setPageContext?.({
      topic: "project_detail",
      topicLabelZh: project.title,
      topicLabelEn: project.title,
      summary: isZh
        ? `项目详情，当前状态 ${project.projectStatus}，MVP 状态 ${project.mvpStatus}。`
        : `Project detail. Status ${project.projectStatus}, MVP ${project.mvpStatus}.`,
      personas: [],
    });
  }, [isZh, project, setPageContext]);

  const sourceOpportunity = opportunities.find((item) => item.id === project?.sourceOpportunityId) ?? null;
  const linkedProduct = products.find((item) => item.id === project?.productId) ?? null;
  const canCreateProduct = products.length < previewFeatureConfig.products.maxCount && !project?.productId;

  const groupedTasks = useMemo(() => {
    return BOARD_COLUMNS.map((column) => ({
      column,
      items: tasks.filter((task) => task.status === column),
    }));
  }, [tasks]);

  const progressByCategory = useMemo(() => {
    const bucket = new Map<string, { total: number; done: number }>();
    tasks.forEach((task) => {
      const current = bucket.get(task.category) ?? { total: 0, done: 0 };
      current.total += 1;
      if (task.status === "done" || task.status === "validated") current.done += 1;
      bucket.set(task.category, current);
    });
    return Array.from(bucket.entries()).map(([category, values]) => ({
      category,
      total: values.total,
      done: values.done,
      percent: values.total ? Math.round((values.done / values.total) * 100) : 0,
    }));
  }, [tasks]);

  const handleSaveProject = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!project) return;
    const formData = new FormData(event.currentTarget);
    try {
      const updated = await updateProjectItem({
        id: project.id,
        title: String(formData.get("title") || ""),
        owner: String(formData.get("owner") || ""),
        projectStatus: String(formData.get("projectStatus") || ""),
        mvpStatus: String(formData.get("mvpStatus") || ""),
        summary: String(formData.get("summary") || ""),
        nextAction: String(formData.get("nextAction") || ""),
        targetReleaseAt: String(formData.get("targetReleaseAt") || "") || null,
      });
      setProject(updated);
    } catch (err) {
      setError(String(err));
    }
  };

  const handleCreateTask = async (event: FormEvent) => {
    event.preventDefault();
    if (!project || !taskTitle.trim()) return;
    try {
      const created = await createProjectTask({
        projectId: project.id,
        title: taskTitle.trim(),
        status: taskColumn,
        category: taskCategory,
        isMvp: taskMvp === "true",
        sortOrder: tasks.length,
      });
      setTasks((curr) => [...curr, created]);
      setTaskTitle("");
      setTaskColumn("todo");
      setTaskCategory("feature");
      setTaskMvp("true");
    } catch (err) {
      setError(String(err));
    }
  };

  const handleAdvanceTask = async (task: ProjectTask) => {
    const currentIndex = BOARD_COLUMNS.indexOf(task.status);
    const nextColumn = BOARD_COLUMNS[Math.min(currentIndex + 1, BOARD_COLUMNS.length - 1)];
    try {
      const updated = await updateProjectTask({
        id: task.id,
        status: nextColumn,
        completionPercent: Math.min(task.completionPercent + 20, 100),
      });
      setTasks((curr) => curr.map((item) => item.id === task.id ? updated : item));
    } catch (err) {
      setError(String(err));
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      await deleteProjectTask(taskId);
      setTasks((curr) => curr.filter((item) => item.id !== taskId));
    } catch (err) {
      setError(String(err));
    }
  };

  const handleCreateMilestone = async (event: FormEvent) => {
    event.preventDefault();
    if (!project || !milestoneTitle.trim()) return;
    try {
      const created = await createProjectMilestone({
        projectId: project.id,
        title: milestoneTitle.trim(),
        targetDate: milestoneDate || null,
      });
      setMilestones((curr) => [...curr, created]);
      setMilestoneTitle("");
      setMilestoneDate("");
    } catch (err) {
      setError(String(err));
    }
  };

  const handleDeleteMilestone = async (milestoneId: string) => {
    try {
      await deleteProjectMilestone(milestoneId);
      setMilestones((curr) => curr.filter((item) => item.id !== milestoneId));
    } catch (err) {
      setError(String(err));
    }
  };

  const handlePromoteToProduct = async () => {
    if (!project || !canCreateProduct) return;
    try {
      const createdProduct = await createProductItem({
        title: project.title,
        sourceProjectId: project.id,
        valueProposition: project.summary,
        targetUser: sourceOpportunity?.rawTargetUser ?? "",
        recentStatusSummary: project.nextAction,
      });
      const updatedProject = await updateProjectItem({
        id: project.id,
        productId: createdProduct.id,
      });
      await Promise.all([
        createJourneyLink({
          fromType: "project",
          fromId: project.id,
          toType: "product",
          toId: createdProduct.id,
          relationType: "promoted_to_product",
        }),
        createJourneyEvent({
          entityType: "product",
          entityId: createdProduct.id,
          productId: createdProduct.id,
          eventType: "product_created",
          eventTitle: isZh ? "项目升级为产品" : "Project promoted to product",
          eventSummary: updatedProject.summary,
          fromStatus: updatedProject.mvpStatus,
          toStatus: createdProduct.productStatus,
          metadataJson: JSON.stringify({ sourceProjectId: project.id }),
        }),
      ]);
      setProject(updatedProject);
      setProducts((curr) => [createdProduct, ...curr]);
      navigate(`/products/${createdProduct.id}`);
    } catch (err) {
      setError(String(err));
    }
  };

  if (!project) {
    return (
      <div className="workspace-stack">
        <div className="panel"><p>{error || (isZh ? "正在加载项目..." : "Loading project...")}</p></div>
      </div>
    );
  }

  return (
    <div className="workspace-stack project-detail-stack">
      <div className="project-detail-hero">
        <button className="ghost-btn" onClick={() => navigate("/projects")}>
          <ArrowLeft size={16} /> {isZh ? "返回项目列表" : "Back"}
        </button>
        <div className="project-detail-actions">
          {linkedProduct ? (
            <button className="btn btn-secondary" onClick={() => navigate(`/products/${linkedProduct.id}`)}>
              <Boxes size={16} />
              {isZh ? "查看关联产品" : "Open Product"}
            </button>
          ) : (
            <button className="btn btn-primary" onClick={handlePromoteToProduct} disabled={!canCreateProduct}>
              <Sparkles size={16} />
              {isZh ? "升级为产品" : "Promote to Product"}
            </button>
          )}
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>{project.title}</h2>
          <p>{isZh ? "项目层关注 MVP 执行、功能拆解和验证节奏。" : "Projects focus on MVP execution, feature breakdown, and validation cadence."}</p>
        </div>
        <form className="form-group" onSubmit={handleSaveProject}>
          <div className="form-grid form-grid-3">
            <label>
              <span className="form-control-label">{isZh ? "项目标题" : "Project Title"}</span>
              <input name="title" defaultValue={project.title} />
            </label>
            <label>
              <span className="form-control-label">{isZh ? "负责人" : "Owner"}</span>
              <input name="owner" defaultValue={project.owner} />
            </label>
            <label>
              <span className="form-control-label">{isZh ? "目标上线" : "Target Release"}</span>
              <input name="targetReleaseAt" type="date" defaultValue={project.targetReleaseAt ?? ""} />
            </label>
          </div>
          <div className="form-grid form-grid-2">
            <label>
              <span className="form-control-label">{isZh ? "项目状态" : "Project Status"}</span>
              <select name="projectStatus" defaultValue={project.projectStatus}>
                <option value="planning">{isZh ? "规划中" : "Planning"}</option>
                <option value="building">{isZh ? "开发中" : "Building"}</option>
                <option value="testing">{isZh ? "测试中" : "Testing"}</option>
                <option value="validated">{isZh ? "已验证" : "Validated"}</option>
              </select>
            </label>
            <label>
              <span className="form-control-label">{isZh ? "MVP 状态" : "MVP Status"}</span>
              <select name="mvpStatus" defaultValue={project.mvpStatus}>
                <option value="scope">{isZh ? "范围定义" : "Scope"}</option>
                <option value="design">{isZh ? "设计中" : "Design"}</option>
                <option value="building">{isZh ? "开发中" : "Building"}</option>
                <option value="testing">{isZh ? "测试中" : "Testing"}</option>
                <option value="validated">{isZh ? "已验证" : "Validated"}</option>
              </select>
            </label>
          </div>
          <div className="form-grid form-grid-2">
            <label>
              <span className="form-control-label">{isZh ? "项目摘要" : "Summary"}</span>
              <textarea name="summary" defaultValue={project.summary} rows={3} />
            </label>
            <label>
              <span className="form-control-label">{isZh ? "下一步动作" : "Next Action"}</span>
              <textarea name="nextAction" defaultValue={project.nextAction} rows={3} />
            </label>
          </div>
          <div className="detail-inline-meta">
            {sourceOpportunity ? <span>{isZh ? "来源机会：" : "Source opportunity:"} {sourceOpportunity.title}</span> : null}
            {linkedProduct ? <span>{isZh ? "已关联产品：" : "Linked product:"} {linkedProduct.title}</span> : null}
          </div>
          <div className="form-actions-end">
            <button type="submit" className="btn btn-primary">
              <Save size={16} />
              {isZh ? "保存项目摘要" : "Save Project"}
            </button>
          </div>
        </form>
      </div>

      <div className="project-detail-grid">
        <div className="panel">
          <div className="panel-header">
            <h2>{isZh ? "MVP 看板" : "MVP Board"}</h2>
            <p>{isZh ? "按列推进功能卡片，快速标记 MVP 范围和进度。" : "Move cards through columns to track MVP progress."}</p>
          </div>
          <form className="task-inline-form" onSubmit={handleCreateTask}>
            <input value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder={isZh ? "添加功能或任务" : "Add a task"} />
            <DropdownSelect value={taskColumn} onChange={setTaskColumn} options={BOARD_COLUMNS.map((item) => ({ value: item, label: item }))} />
            <DropdownSelect value={taskCategory} onChange={setTaskCategory} options={[
              { value: "feature", label: isZh ? "功能" : "Feature" },
              { value: "research", label: isZh ? "调研" : "Research" },
              { value: "design", label: isZh ? "设计" : "Design" },
              { value: "growth", label: isZh ? "增长" : "Growth" },
            ]} />
            <DropdownSelect value={taskMvp} onChange={setTaskMvp} options={[
              { value: "true", label: isZh ? "MVP 必做" : "MVP" },
              { value: "false", label: isZh ? "可延期" : "Later" },
            ]} />
            <button className="btn btn-primary" type="submit"><Plus size={16} /></button>
          </form>
          <div className="kanban-board">
            {groupedTasks.map((group) => (
              <div key={group.column} className="kanban-column">
                <header>
                  <strong>{group.column}</strong>
                  <span>{group.items.length}</span>
                </header>
                <div className="kanban-cards">
                  {group.items.map((task) => (
                    <article key={task.id} className="kanban-card">
                      <div className="kanban-card-head">
                        <strong>{task.title}</strong>
                        <button className="icon-btn danger" onClick={() => void handleDeleteTask(task.id)}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <div className="card-foot">
                        <span className="tag tag-gray">{task.category}</span>
                        {task.isMvp ? <span className="tag tag-gray">MVP</span> : null}
                      </div>
                      <button className="btn btn-secondary" onClick={() => void handleAdvanceTask(task)}>
                        {isZh ? "推进一列" : "Advance"}
                      </button>
                    </article>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="stack-side-panel">
          <div className="panel">
            <div className="panel-header">
              <h2>{isZh ? "功能拆解进度" : "Feature Breakdown"}</h2>
            </div>
            <div className="status-list">
              {progressByCategory.length ? progressByCategory.map((item) => (
                <div key={item.category} className="status-item">
                  <div>
                    <strong>{item.category}</strong>
                    <small>{item.done}/{item.total}</small>
                  </div>
                  <span>{item.percent}%</span>
                </div>
              )) : <div className="empty-list">{isZh ? "先添加任务卡片。" : "Add task cards first."}</div>}
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <h2>{isZh ? "里程碑" : "Milestones"}</h2>
            </div>
            <form className="task-inline-form" onSubmit={handleCreateMilestone}>
              <input value={milestoneTitle} onChange={(e) => setMilestoneTitle(e.target.value)} placeholder={isZh ? "新增里程碑" : "New milestone"} />
              <input type="date" value={milestoneDate} onChange={(e) => setMilestoneDate(e.target.value)} />
              <button className="btn btn-primary" type="submit"><Plus size={16} /></button>
            </form>
            <div className="timeline-list">
              {milestones.map((item) => (
                <div key={item.id} className="timeline-item">
                  <div>
                    <strong>{item.title}</strong>
                    <small>{item.targetDate || (isZh ? "未设日期" : "No date")}</small>
                  </div>
                  <button className="icon-btn danger" onClick={() => void handleDeleteMilestone(item.id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <h2>{isZh ? "近期记录" : "Recent Events"}</h2>
            </div>
            <div className="timeline-list">
              {events.length ? events.slice(0, 6).map((item) => (
                <div key={item.id} className="timeline-item">
                  <div>
                    <strong>{item.eventTitle}</strong>
                    <small>{item.createdAt}</small>
                  </div>
                  <CheckCircle2 size={16} />
                </div>
              )) : <div className="empty-list">{isZh ? "还没有记录。" : "No events yet."}</div>}
            </div>
          </div>
        </div>
      </div>

      {error ? <div className="error-text">{error}</div> : null}
    </div>
  );
}
