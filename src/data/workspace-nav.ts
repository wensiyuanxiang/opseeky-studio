import {
  MessagesSquare,
  Lightbulb,
  Target,
} from "lucide-react";

import type { WorkspaceNavItem } from "../types/navigation";

export const workspaceNavItems: WorkspaceNavItem[] = [
  {
    key: "chat",
    labelZh: "对话首页",
    labelEn: "Chat",
    descriptionZh: "与不同智能体沟通、沉淀灵感",
    descriptionEn: "Talk to different agents and capture ideas",
    path: "/chat",
    icon: MessagesSquare,
  },
  {
    key: "ideas",
    labelZh: "想法管理",
    labelEn: "Ideas",
    descriptionZh: "想法记录与快速诊断（3 步生成报告）",
    descriptionEn: "Ideas and quick diagnosis (3-step report)",
    path: "/ideas",
    icon: Lightbulb,
  },
  {
    key: "opportunities",
    labelZh: "机会管理",
    labelEn: "Opportunities",
    descriptionZh: "机会立项与 12 步深度分析、逐步打磨",
    descriptionEn: "Opportunities and 12-step deep analysis",
    path: "/opportunities",
    icon: Target,
  },
];

export const settingsPath = "/settings";
