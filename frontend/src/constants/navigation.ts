import {
  Database,
  SlidersHorizontal,
  PlayCircle,
  TrendingDown,
  BarChart3,
  PieChart,
  GitCompare,
  Activity,
  Users,
  FolderArchive,
  ShieldCheck,
  BookOpen,
  LayoutDashboard,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const DASHBOARD_NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { href: "/", label: "Workspace Home", icon: LayoutDashboard },
    ],
  },
  {
    label: "Data Pipeline",
    items: [
      { href: "/datasets", label: "Datasets", icon: Database },
      { href: "/preprocessing", label: "Preprocessing", icon: SlidersHorizontal },
    ],
  },
  {
    label: "IP-DCA Modeling",
    items: [
      { href: "/experiments", label: "Experiments", icon: PlayCircle },
      { href: "/elbow", label: "Elbow Search", icon: TrendingDown },
      { href: "/algorithms", label: "Algorithm Docs", icon: BookOpen },
    ],
  },
  {
    label: "Evaluation & Analytics",
    items: [
      { href: "/evaluation", label: "Evaluation", icon: BarChart3 },
      { href: "/visualization", label: "Visualization", icon: PieChart },
      { href: "/comparison", label: "Comparison", icon: GitCompare },
      { href: "/sensitivity", label: "Sensitivity", icon: Activity },
    ],
  },
  {
    label: "Insights & Governance",
    items: [
      { href: "/cluster-analysis", label: "Cluster Analysis", icon: Users },
      { href: "/artifacts", label: "Artifacts", icon: FolderArchive },
      { href: "/privacy", label: "Data Privacy", icon: ShieldCheck },
    ],
  },
];