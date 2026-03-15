import {
  MessagesSquare,
  Lightbulb,
  Target,
  KanbanSquare,
  Boxes,
} from "lucide-react";

import type { WorkspaceNavItem } from "../types/navigation";

export const workspaceNavItems: WorkspaceNavItem[] = [
  {
    key: "chat",
    labelZh: "首页",
    labelEn: "Chat",
    descriptionZh: "与不同智能体沟通、沉淀灵感",
    descriptionEn: "Talk to different agents and capture ideas",
    path: "/chat",
    icon: MessagesSquare,
  },
  {
    key: "ideas",
    labelZh: "想法",
    labelEn: "Ideas",
    descriptionZh: "想法记录与快速诊断（3 步生成报告）",
    descriptionEn: "Ideas and quick diagnosis (3-step report)",
    path: "/ideas",
    icon: Lightbulb,
  },
  {
    key: "opportunities",
    labelZh: "机会",
    labelEn: "Opportunities",
    descriptionZh: "机会立项与 12 步深度分析、逐步打磨",
    descriptionEn: "Opportunities and 12-step deep analysis",
    path: "/opportunities",
    icon: Target,
  },
  {
    key: "projects",
    labelZh: "项目",
    labelEn: "Projects",
    descriptionZh: "MVP 看板、功能拆解与推进节奏",
    descriptionEn: "MVP boards, feature breakdown, and execution",
    path: "/projects",
    icon: KanbanSquare,
    badge: "Preview",
  },
  {
    key: "products",
    labelZh: "产品",
    labelEn: "Products",
    descriptionZh: "产品定位、健康度与运营状态",
    descriptionEn: "Positioning, health, and product operations",
    path: "/products",
    icon: Boxes,
    badge: "Preview",
  },
];

export const settingsPath = "/settings";
