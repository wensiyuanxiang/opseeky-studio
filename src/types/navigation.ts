import type { LucideIcon } from "lucide-react";

export type WorkspaceNavItem = {
  key: string;
  labelZh: string;
  labelEn: string;
  descriptionZh: string;
  descriptionEn: string;
  path: string;
  icon: LucideIcon;
  badge?: string;
};
