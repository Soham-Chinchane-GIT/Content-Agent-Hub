import { Link } from "wouter";
import { motion } from "framer-motion";
import { useGetDashboardSummary } from "@workspace/api-client-react";
import { useListProjects } from "@workspace/api-client-react";
import {
  FolderOpen,
  FileCheck,
  Clock,
  AlertTriangle,
  Sparkles,
  TrendingUp,
  BarChart3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.08 } },
};

const item = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35 } },
};

export default function Dashboard() {
  const { data: summary, isLoading: summaryLoading } = useGetDashboardSummary();
  const { data: projects, isLoading: projectsLoading } = useListProjects();

  const stats = summary
    ? [
        { label: "Projects", value: summary.totalProjects, icon: FolderOpen, color: "text-primary" },
        { label: "Total Assets", value: summary.totalAssets, icon: BarChart3, color: "text-chart-2" },
        { label: "Approved", value: summary.approvedAssets, icon: FileCheck, color: "text-chart-3" },
        { label: "Pending", value: summary.pendingAssets, icon: Clock, color: "text-chart-4" },
        { label: "Rejected", value: summary.rejectedAssets, icon: AlertTriangle, color: "text-chart-5" },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Overview of your AI marketing content</p>
        </div>
        <Link href="/projects/new">
          <Button>
            <Sparkles className="w-4 h-4 mr-2" />
            New Project
          </Button>
        </Link>
      </div>

      {/* Stats Grid */}
      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        className="grid grid-cols-2 lg:grid-cols-5 gap-3"
      >
        {summaryLoading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-lg" />
          ))
        ) : stats.length ? (
          stats.map((s) => (
            <motion.div key={s.label} variants={item}>
              <Card className="hover-elevate">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className={`${s.color} mt-0.5`}>
                      <s.icon className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-2xl font-bold">{s.value}</div>
                      <div className="text-xs text-muted-foreground">{s.label}</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))
        ) : (
          <div className="col-span-full text-center py-10 text-muted-foreground">
            No data yet. Create your first project to get started.
          </div>
        )}
      </motion.div>

      {/* Platform Breakdown + Recent Projects */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="hover-elevate">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Assets by Platform</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {summaryLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))
            ) : summary?.assetsByPlatform && summary.assetsByPlatform.length > 0 ? (
              summary.assetsByPlatform.map((p) => (
                <div key={p.platform} className="flex items-center gap-3">
                  <span className="text-sm capitalize w-24 truncate">{p.platform.replace(/_/g, " ")}</span>
                  <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full"
                      style={{ width: `${p.count ? (p.approved / p.count) * 100 : 0}%` }}
                    />
                  </div>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {p.approved}/{p.count}
                  </span>
                </div>
              ))
            ) : (
              <div className="text-sm text-muted-foreground py-4 text-center">No platform data yet</div>
            )}
          </CardContent>
        </Card>

        <Card className="hover-elevate">
          <CardHeader className="pb-3 flex items-center justify-between">
            <CardTitle className="text-sm font-medium">Recent Projects</CardTitle>
            <Link href="/projects" className="text-xs text-primary hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {projectsLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full mb-2" />
              ))
            ) : projects && projects.length > 0 ? (
              <div className="space-y-2">
                {projects.slice(0, 5).map((p) => (
                  <Link
                    key={p.id}
                    href={`/projects/${p.id}`}
                    className="flex items-center justify-between p-3 rounded-md hover:bg-muted/50 transition-colors"
                  >
                    <div>
                      <div className="text-sm font-medium">{p.name}</div>
                      <div className="text-xs text-muted-foreground">{p.productName}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full ${
                          p.status === "completed"
                            ? "bg-chart-3/15 text-chart-3"
                            : p.status === "generating"
                            ? "bg-chart-4/15 text-chart-4"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {p.status}
                      </span>
                      <TrendingUp className="w-4 h-4 text-muted-foreground" />
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="text-sm text-muted-foreground py-4 text-center">
                No projects yet. Create your first one.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
