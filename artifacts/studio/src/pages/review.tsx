import { useState } from "react";
import { useRoute } from "wouter";
import { motion } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListProjectAssets,
  useApproveAsset,
  useRejectAsset,
  useRegenerateAsset,
  useUpdateAsset,
  useApproveAllAssets,
  useGetProject,
  useGetProjectSummary,
  getListProjectAssetsQueryKey,
  getGetProjectSummaryQueryKey,
  getGetProjectQueryKey,
} from "@workspace/api-client-react";
import {
  Check,
  X,
  RefreshCw,
  Pencil,
  Sparkles,
  Image,
  Type,
  Hash,
  Clapperboard,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const contentTypeIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  caption: Type,
  hashtags: Hash,
  image: Image,
  video: Clapperboard,
};

const statusColors: Record<string, string> = {
  pending_review: "text-chart-4",
  approved: "text-chart-3",
  rejected: "text-chart-5",
  generating: "text-primary",
};

export default function ReviewPage() {
  const [match, params] = useRoute("/projects/:id/review");
  const id = match ? parseInt(params.id, 10) : 0;
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [platformFilter, setPlatformFilter] = useState<string>("all");
  const [editingAsset, setEditingAsset] = useState<number | null>(null);
  const [editText, setEditText] = useState("");
  const [rejectAsset, setRejectAsset] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const { data: assets, isLoading } = useListProjectAssets(id, { query: { enabled: !!id } as any });
  const { data: summary } = useGetProjectSummary(id, { query: { enabled: !!id } as any });
  const { data: project } = useGetProject(id, { query: { enabled: !!id } as any });

  const approve = useApproveAsset();
  const reject = useRejectAsset();
  const regenerate = useRegenerateAsset();
  const updateAsset = useUpdateAsset();
  const approveAll = useApproveAllAssets();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getListProjectAssetsQueryKey(id) });
    queryClient.invalidateQueries({ queryKey: getGetProjectSummaryQueryKey(id) });
    queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(id) });
  };

  const handleApprove = async (assetId: number) => {
    try {
      await approve.mutateAsync({ assetId });
      toast.success("Asset approved");
      invalidate();
    } catch (e: any) {
      toast.error(e.message || "Failed to approve");
    }
  };

  const handleReject = async (assetId: number) => {
    try {
      await reject.mutateAsync({ assetId, data: { reason: rejectReason } });
      toast.success("Asset rejected");
      setRejectAsset(null);
      setRejectReason("");
      invalidate();
    } catch (e: any) {
      toast.error(e.message || "Failed to reject");
    }
  };

  const handleRegenerate = async (assetId: number) => {
    try {
      await regenerate.mutateAsync({ assetId });
      toast.success("Regeneration queued");
      invalidate();
    } catch (e: any) {
      toast.error(e.message || "Failed to regenerate");
    }
  };

  const handleEditSave = async (assetId: number) => {
    try {
      await updateAsset.mutateAsync({ assetId, data: { textContent: editText } });
      toast.success("Asset updated");
      setEditingAsset(null);
      invalidate();
    } catch (e: any) {
      toast.error(e.message || "Failed to update");
    }
  };

  const handleApproveAll = async () => {
    try {
      const result = await approveAll.mutateAsync({ id });
      toast.success(`${result.count} assets approved`);
      invalidate();
    } catch (e: any) {
      toast.error(e.message || "Failed to approve all");
    }
  };

  // Collect unique platforms
  const allPlatforms = [...new Set((assets || []).map((a) => a.platform))];

  // Filter assets by both status and platform
  const filteredAssets = (assets || []).filter((a) => {
    const statusOk =
      statusFilter === "all" ||
      (statusFilter === "pending" && a.status === "pending_review") ||
      (statusFilter === "approved" && a.status === "approved") ||
      (statusFilter === "rejected" && a.status === "rejected");
    const platformOk = platformFilter === "all" || a.platform === platformFilter;
    return statusOk && platformOk;
  });

  // Group by platform/contentType
  const grouped = filteredAssets.reduce((acc, a) => {
    const key = `${a.platform}-${a.contentType}`;
    if (!acc[key]) acc[key] = { platform: a.platform, contentType: a.contentType, assets: [] as typeof filteredAssets };
    acc[key].assets.push(a);
    return acc;
  }, {} as Record<string, { platform: string; contentType: string; assets: typeof filteredAssets }>);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Approval Center</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {project?.name} &middot; {summary?.approvedAssets} approved, {summary?.pendingAssets} pending
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={handleApproveAll}>
            <Check className="w-4 h-4 mr-1" />
            Approve All
          </Button>
        </div>
      </div>

      {/* Platform filter tabs */}
      {allPlatforms.length > 1 && (
        <div className="flex items-center gap-1 flex-wrap">
          <span className="text-xs text-muted-foreground mr-1">Platform:</span>
          <div className="flex items-center gap-1 bg-muted rounded-md p-0.5 flex-wrap">
            <button
              onClick={() => setPlatformFilter("all")}
              className={`px-3 py-1 rounded text-xs transition-colors ${
                platformFilter === "all" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              All
            </button>
            {allPlatforms.map((p) => (
              <button
                key={p}
                onClick={() => setPlatformFilter(p)}
                className={`px-3 py-1 rounded text-xs transition-colors capitalize ${
                  platformFilter === p ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
                }`}
              >
                {p.replace(/_/g, " ")}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Status filter tabs */}
      <div className="flex items-center gap-1 flex-wrap">
        <span className="text-xs text-muted-foreground mr-1">Status:</span>
        <div className="flex items-center gap-1 bg-muted rounded-md p-0.5">
          {(["all", "pending", "approved", "rejected"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setStatusFilter(f)}
              className={`px-3 py-1 rounded text-xs transition-colors ${
                statusFilter === f ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 bg-muted rounded-lg animate-pulse" />
          ))}
        </div>
      ) : Object.keys(grouped).length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Sparkles className="w-10 h-10 mx-auto mb-3 opacity-50" />
          <p>No assets to review. Generate content first.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([key, group]) => {
            const Icon = contentTypeIcons[group.contentType] || Type;
            return (
              <div key={key} className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <span className="capitalize text-muted-foreground">{group.platform.replace(/_/g, " ")}</span>
                  <span className="text-muted-foreground">/</span>
                  <Icon className="w-3.5 h-3.5" />
                  <span className="capitalize">{group.contentType}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {group.assets.map((a) => (
                    <motion.div
                      key={a.id}
                      layout
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.2 }}
                    >
                      <Card
                        className={`hover-elevate overflow-hidden ${
                          a.status === "approved" ? "border-chart-3/30" : a.status === "rejected" ? "border-chart-5/30" : ""
                        }`}
                      >
                        <CardContent className="p-4">
                          {/* Status bar */}
                          <div className="flex items-center gap-2 mb-3">
                            <span
                              className={`text-xs font-medium ${statusColors[a.status] || "text-muted-foreground"}`}
                            >
                              {a.status.replace(/_/g, " ")}
                            </span>
                            {a.qualityScore != null && (
                              <span className="text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                                Score: {a.qualityScore.toFixed(1)}/10
                              </span>
                            )}
                          </div>

                          {/* Content */}
                          <div className="mb-3">
                            {a.contentType === "image" || a.contentType === "video" ? (
                              a.fileUrl ? (
                                <img
                                  src={a.fileUrl}
                                  alt="Generated"
                                  className="w-full h-40 object-cover rounded-md bg-muted"
                                />
                              ) : (
                                <div className="w-full h-40 rounded-md bg-muted flex items-center justify-center text-muted-foreground text-sm">
                                  <Image className="w-8 h-8 mr-2 opacity-50" />
                                  Generating...
                                </div>
                              )
                            ) : (
                              <div className="text-sm text-muted-foreground">
                                {editingAsset === a.id ? (
                                  <Textarea
                                    value={editText}
                                    onChange={(e) => setEditText(e.target.value)}
                                    rows={3}
                                    className="text-sm"
                                  />
                                ) : (
                                  <div className="line-clamp-4">{a.textContent || "No content"}</div>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Prompt used */}
                          {a.promptUsed && (
                            <div className="text-xs text-muted-foreground mb-2 line-clamp-1">
                              Prompt: {a.promptUsed}
                            </div>
                          )}

                          {/* Actions */}
                          <div className="flex items-center gap-1">
                            {a.status !== "approved" && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-chart-3 hover:text-chart-3 hover:bg-chart-3/10"
                                onClick={() => handleApprove(a.id)}
                                disabled={approve.isPending}
                              >
                                <Check className="w-3.5 h-3.5" />
                              </Button>
                            )}
                            {a.status !== "rejected" && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-chart-5 hover:text-chart-5 hover:bg-chart-5/10"
                                onClick={() => {
                                  setRejectAsset(a.id);
                                  setRejectReason("");
                                }}
                                disabled={reject.isPending}
                              >
                                <X className="w-3.5 h-3.5" />
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-primary hover:text-primary hover:bg-primary/10"
                              onClick={() => handleRegenerate(a.id)}
                              disabled={regenerate.isPending}
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                            </Button>
                            {(a.contentType === "caption" || a.contentType === "hashtags") && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-muted-foreground hover:text-foreground"
                                onClick={() => {
                                  if (editingAsset === a.id) {
                                    handleEditSave(a.id);
                                  } else {
                                    setEditingAsset(a.id);
                                    setEditText(a.textContent || "");
                                  }
                                }}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </Button>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reject Dialog */}
      <Dialog open={rejectAsset !== null} onOpenChange={() => setRejectAsset(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Asset</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Textarea
              placeholder="Reason for rejection..."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={3}
            />
            <Button
              onClick={() => rejectAsset && handleReject(rejectAsset)}
              className="w-full"
              variant="destructive"
            >
              Reject
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
