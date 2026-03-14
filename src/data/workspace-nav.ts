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
    descriptionZh: "想法看板、分类与快速诊断入口",
    descriptionEn: "Idea board, categories and quick diagnosis",
    path: "/ideas",
    icon: Lightbulb,
  },
  {
    key: "opportunities",
    labelZh: "机会管理",
    labelEn: "Opportunities",
    descriptionZh: "从想法升级后的机会与深度分析",
    descriptionEn: "Upgraded opportunities and deep analysis",
    path: "/opportunities",
    icon: Target,
  },
];

export const settingsPath = "/settings/model-center";
