import { useState } from "react";
import { Link, useRoute } from "wouter";
import { motion } from "framer-motion";
import {
  useGetProject,
  useGetProjectPlatforms,
  useListProjectJobs,
  useGetProjectSummary,
  useGetCampaignBrief,
  useStartGeneration,
  useListProjectAssets,
} from "@workspace/api-client-react";
import {
  ArrowLeft,
  Sparkles,
  CheckCircle,
  Clock,
  AlertCircle,
  Play,
  Image,
  Type,
  Hash,
  Clapperboard,
  BarChart3,
  TrendingUp,
  Target,
  Eye,
  Download,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

const contentTypeIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  caption: Type,
  hashtags: Hash,
  image: Image,
  video: Clapperboard,
};

export default function ProjectDetail() {
  const [match, params] = useRoute("/projects/:id");
  const id = match ? parseInt(params.id, 10) : 0;
  const [tab, setTab] = useState("overview");

  const { data: project, isLoading: projLoading } = useGetProject(id, { query: { enabled: !!id } as any });
  const { data: platforms } = useGetProjectPlatforms(id, { query: { enabled: !!id } as any });
  const { data: jobs } = useListProjectJobs(id, { query: { enabled: !!id, refetchInterval: 2000 } as any });
  const { data: summary } = useGetProjectSummary(id, { query: { enabled: !!id } as any });
  const { data: brief } = useGetCampaignBrief(id, { query: { enabled: !!id } as any });
  const { data: assets } = useListProjectAssets(id, { query: { enabled: !!id } as any });
  const startGen = useStartGeneration();

  const latestJob = jobs?.[0];
  const isGenerating = latestJob?.status === "running" || latestJob?.status === "queued";

  const handleGenerate = async () => {
    try {
      await startGen.mutateAsync({ id, data: { forceRegenerate: true } });
      toast.success("Generation started!");
    } catch (e: any) {
      toast.error(e.message || "Failed to start generation");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <Link href="/projects">
          <ArrowLeft className="w-4 h-4 text-muted-foreground hover:text-foreground" />
        </Link>
        <span className="text-muted-foreground text-sm">Projects</span>
        <span className="text-muted-foreground text-sm">/</span>
        {projLoading ? (
          <Skeleton className="h-4 w-32" />
        ) : (
          <span className="text-sm font-medium">{project?.name}</span>
        )}
      </div>

      <div className="flex items-center justify-between">
        <div>
          {projLoading ? (
            <Skeleton className="h-8 w-48 mb-1" />
          ) : (
            <h1 className="text-2xl font-bold tracking-tight">{project?.name}</h1>
          )}
          <p className="text-sm text-muted-foreground">
            {project?.productName} &middot; {project?.industry}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/projects/${id}/review`}>
            <Button variant="outline" size="sm">
              <Eye className="w-4 h-4 mr-2" />
              Review
            </Button>
          </Link>
          <Link href={`/projects/${id}/download`}>
            <Button variant="outline" size="sm">
              <Download className="w-4 h-4 mr-2" />
              Download
            </Button>
          </Link>
          <Button size="sm" onClick={handleGenerate} disabled={isGenerating || startGen.isPending}>
            {isGenerating ? (
              <>
                <Zap className="w-4 h-4 mr-2 animate-pulse" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 mr-2" />
                Generate
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Status Badge */}
      <div className="flex items-center gap-2">
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium ${
            project?.status === "completed"
              ? "bg-chart-3/15 text-chart-3"
              : project?.status === "generating"
              ? "bg-chart-4/15 text-chart-4"
              : project?.status === "failed"
              ? "bg-chart-5/15 text-chart-5"
              : "bg-muted text-muted-foreground"
          }`}
        >
          {project?.status === "completed" ? (
            <CheckCircle className="w-3 h-3" />
          ) : project?.status === "generating" ? (
            <Clock className="w-3 h-3 animate-pulse" />
          ) : project?.status === "failed" ? (
            <AlertCircle className="w-3 h-3" />
          ) : null}
          {project?.status}
        </span>
        {platforms && (
          <div className="flex gap-1">
            {platforms.map((p) => (
              <span key={p.platform} className="text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground capitalize">
                {p.platform.replace(/_/g, " ")}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Generation Progress */}
      {isGenerating && latestJob && (
        <Card className="border-chart-4/30 bg-chart-4/5">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Play className="w-4 h-4 text-chart-4 animate-pulse" />
                <span className="text-sm font-medium">AI Generation in Progress</span>
              </div>
              <span className="text-xs text-muted-foreground">
                {latestJob.progress}% &middot; {latestJob.completedAssets}/{latestJob.totalAssets} assets
              </span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-chart-4 rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${latestJob.progress}%` }}
                transition={{ duration: 0.5 }}
              />
            </div>
            {latestJob.currentAgent && (
              <div className="text-xs text-muted-foreground">
                Current agent: <span className="text-foreground font-medium">{latestJob.currentAgent}</span>
              </div>
            )}
            {latestJob.agentLog && latestJob.agentLog.length > 0 && (
              <div className="bg-background/60 rounded-md p-2 font-mono text-xs text-muted-foreground max-h-24 overflow-y-auto space-y-0.5">
                {latestJob.agentLog.slice(-8).map((log, i) => (
                  <div key={i} className="flex gap-2">
                    <span className="text-primary/50">[{i + 1}]</span>
                    <span>{log}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="assets">Asset Library</TabsTrigger>
          <TabsTrigger value="brief">Campaign Brief</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4 mt-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Card className="hover-elevate">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <BarChart3 className="w-5 h-5 text-primary" />
                  <div>
                    <div className="text-xl font-bold">{summary?.totalAssets || 0}</div>
                    <div className="text-xs text-muted-foreground">Total Assets</div>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="hover-elevate">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <CheckCircle className="w-5 h-5 text-chart-3" />
                  <div>
                    <div className="text-xl font-bold">{summary?.approvedAssets || 0}</div>
                    <div className="text-xs text-muted-foreground">Approved</div>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="hover-elevate">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <Clock className="w-5 h-5 text-chart-4" />
                  <div>
                    <div className="text-xl font-bold">{summary?.pendingAssets || 0}</div>
                    <div className="text-xs text-muted-foreground">Pending</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {brief && (
            <Card className="hover-elevate">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Target className="w-4 h-4 text-primary" />
                  Campaign Brief
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="text-xs text-muted-foreground mb-1">Campaign Angle</div>
                  <div className="text-sm">{brief.campaignAngle}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground mb-1">Target Persona</div>
                  <div className="text-sm">{brief.targetPersona}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground mb-1">CTA</div>
                  <div className="text-sm font-medium">{brief.cta}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground mb-1">Key Selling Points</div>
                  <div className="flex flex-wrap gap-1.5">
                    {brief.keySellingPoints.map((kp, i) => (
                      <span key={i} className="text-xs px-2 py-0.5 rounded bg-muted text-foreground">
                        {kp}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground mb-1">Emotional Triggers</div>
                  <div className="flex flex-wrap gap-1.5">
                    {brief.emotionalTriggers.map((et, i) => (
                      <span key={i} className="text-xs px-2 py-0.5 rounded bg-primary/10 text-primary">
                        {et}
                      </span>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="assets" className="mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {assets && assets.length > 0 ? (
              assets.map((a) => (
                <Card key={a.id} className="hover-elevate">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xs px-2 py-0.5 rounded bg-muted capitalize">{a.platform}</span>
                      <span className="text-xs px-2 py-0.5 rounded bg-primary/10 text-primary capitalize">{a.contentType}</span>
                      <span className={`text-xs ml-auto ${a.status === "approved" ? "text-chart-3" : a.status === "rejected" ? "text-chart-5" : "text-chart-4"}`}>
                        {a.status}
                      </span>
                    </div>
                    <div className="text-sm line-clamp-3 text-muted-foreground">
                      {a.contentType === "caption" || a.contentType === "hashtags"
                        ? a.textContent
                        : a.contentType === "image"
                        ? a.fileUrl
                          ? "Image generated"
                          : "Image pending"
                        : "Video pending"}
                    </div>
                  </CardContent>
                </Card>
              ))
            ) : (
              <div className="col-span-full text-center py-10 text-muted-foreground">
                No assets yet. Click Generate to create content.
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="brief" className="mt-4">
          {brief ? (
            <Card className="hover-elevate">
              <CardContent className="p-5 space-y-4">
                <div>
                  <div className="text-xs text-muted-foreground mb-1">Target Persona</div>
                  <div className="text-sm">{brief.targetPersona}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground mb-1">Campaign Angle</div>
                  <div className="text-sm">{brief.campaignAngle}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground mb-1">Call to Action</div>
                  <div className="text-sm font-medium text-primary">{brief.cta}</div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-xs text-muted-foreground mb-1">Key Selling Points</div>
                    <ul className="text-sm space-y-1">
                      {brief.keySellingPoints.map((kp, i) => (
                        <li key={i} className="flex items-center gap-2">
                          <TrendingUp className="w-3 h-3 text-primary" />
                          {kp}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground mb-1">Emotional Triggers</div>
                    <ul className="text-sm space-y-1">
                      {brief.emotionalTriggers.map((et, i) => (
                        <li key={i} className="flex items-center gap-2">
                          <Zap className="w-3 h-3 text-chart-4" />
                          {et}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                {brief.platformStrategies && (
                  <div>
                    <div className="text-xs text-muted-foreground mb-1">Platform Strategies</div>
                    <div className="space-y-2">
                      {brief.platformStrategies.map((ps, i) => (
                        <div key={i} className="text-sm border border-border rounded-md p-2">
                          <div className="font-medium capitalize">{ps.platform}</div>
                          <div className="text-muted-foreground">{ps.messagingAngle}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="text-center py-10 text-muted-foreground">
              Campaign brief will be generated when you start content generation.
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
