import { useRoute, Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListProjectAssets,
  useGetProject,
  useApproveAsset,
  getListProjectAssetsQueryKey,
} from "@workspace/api-client-react";
import {
  Download,
  FileArchive,
  Image,
  Type,
  Hash,
  Clapperboard,
  Check,
  Clock,
  XCircle,
  Eye,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

const contentTypeIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  caption: Type,
  hashtags: Hash,
  image: Image,
  video: Clapperboard,
};

const statusConfig: Record<string, { label: string; badge: string; icon: React.ComponentType<{ className?: string }> }> = {
  approved: { label: "Approved", badge: "text-chart-3", icon: Check },
  pending_review: { label: "Pending", badge: "text-chart-4", icon: Clock },
  rejected: { label: "Rejected", badge: "text-chart-5", icon: XCircle },
  generating: { label: "Generating", badge: "text-primary", icon: Clock },
};

export default function DownloadPage() {
  const [match, params] = useRoute("/projects/:id/download");
  const id = match ? parseInt(params.id, 10) : 0;
  const queryClient = useQueryClient();

  const { data: project } = useGetProject(id, { query: { enabled: !!id } as any });
  const { data: assets, isLoading } = useListProjectAssets(id, { query: { enabled: !!id } as any });
  const approve = useApproveAsset();

  const approved = assets?.filter((a) => a.status === "approved") || [];
  const allAssets = assets || [];

  const grouped = allAssets.reduce((acc, a) => {
    if (!acc[a.platform]) acc[a.platform] = [];
    acc[a.platform].push(a);
    return acc;
  }, {} as Record<string, typeof allAssets>);

  const handleDownloadZip = () => {
    window.open(`/api/projects/${id}/download`, "_blank");
  };

  const handleDownloadAsset = (assetId: number) => {
    window.open(`/api/assets/${assetId}/download`, "_blank");
  };

  const handleApprove = async (assetId: number) => {
    try {
      await approve.mutateAsync({ assetId });
      toast.success("Asset approved");
      queryClient.invalidateQueries({ queryKey: getListProjectAssetsQueryKey(id) });
    } catch (e: any) {
      toast.error(e.message || "Failed to approve");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Download Center</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {project?.name} &middot; {approved.length} of {allAssets.length} assets approved
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/projects/${id}/review`}>
            <Button variant="outline" size="sm">
              <Eye className="w-4 h-4 mr-2" />
              Review &amp; Approve
            </Button>
          </Link>
          <Button onClick={handleDownloadZip} disabled={approved.length === 0}>
            <FileArchive className="w-4 h-4 mr-2" />
            Download ZIP ({approved.length})
          </Button>
        </div>
      </div>

      {approved.length === 0 && allAssets.length > 0 && (
        <div className="rounded-lg border border-chart-4/30 bg-chart-4/5 p-4 text-sm text-muted-foreground flex items-start gap-3">
          <Clock className="w-4 h-4 mt-0.5 text-chart-4 shrink-0" />
          <span>
            You have <strong>{allAssets.length} assets</strong> ready to review. Approve them to enable ZIP download.
            <Link href={`/projects/${id}/review`} className="ml-1 text-primary hover:underline">Go to Approval Center →</Link>
          </span>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-lg" />
          ))}
        </div>
      ) : allAssets.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Download className="w-10 h-10 mx-auto mb-3 opacity-50" />
          <p>No assets generated yet. Go to your project to start generation.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(grouped).map(([platform, items]) => (
            <Card key={platform}>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm capitalize flex items-center justify-between">
                  <span>{platform.replace(/_/g, " ")}</span>
                  <span className="text-xs text-muted-foreground font-normal">
                    {items.filter((a) => a.status === "approved").length}/{items.length} approved
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {items.map((a) => {
                    const Icon = contentTypeIcons[a.contentType] || Type;
                    const sc = statusConfig[a.status] || statusConfig.pending_review;
                    const StatusIcon = sc.icon;
                    return (
                      <div
                        key={a.id}
                        className="flex items-center justify-between p-3 rounded-md hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Icon className="w-4 h-4 text-muted-foreground shrink-0" />
                          <div className="min-w-0">
                            <div className="text-sm capitalize">{a.contentType}</div>
                            <div className="text-xs text-muted-foreground line-clamp-1 max-w-xs">
                              {a.textContent || (a.fileUrl ? "Image asset" : "Media asset")}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`text-xs flex items-center gap-0.5 ${sc.badge}`}>
                            <StatusIcon className="w-3 h-3" />
                            {sc.label}
                          </span>
                          {a.status === "pending_review" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-chart-3 hover:text-chart-3 hover:bg-chart-3/10 text-xs h-7 px-2"
                              onClick={() => handleApprove(a.id)}
                              disabled={approve.isPending}
                            >
                              <Check className="w-3 h-3 mr-1" />
                              Approve
                            </Button>
                          )}
                          {a.status === "approved" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDownloadAsset(a.id)}
                            >
                              <Download className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
