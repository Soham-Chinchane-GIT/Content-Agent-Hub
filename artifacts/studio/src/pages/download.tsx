import { useRoute } from "wouter";
import { useListProjectAssets, useGetProject } from "@workspace/api-client-react";
import {
  Download,
  FileArchive,
  Image,
  Type,
  Hash,
  Clapperboard,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const contentTypeIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  caption: Type,
  hashtags: Hash,
  image: Image,
  video: Clapperboard,
};

export default function DownloadPage() {
  const [match, params] = useRoute("/projects/:id/download");
  const id = match ? parseInt(params.id, 10) : 0;

  const { data: project } = useGetProject(id, { query: { enabled: !!id } as any });
  const { data: assets, isLoading } = useListProjectAssets(id, { query: { enabled: !!id } as any });

  const approved = assets?.filter((a) => a.status === "approved") || [];

  const grouped = approved.reduce((acc, a) => {
    if (!acc[a.platform]) acc[a.platform] = [];
    acc[a.platform].push(a);
    return acc;
  }, {} as Record<string, typeof approved>);

  const handleDownloadZip = () => {
    window.open(`/api/projects/${id}/download`, "_blank");
  };

  const handleDownloadAsset = (assetId: number) => {
    window.open(`/api/assets/${assetId}/download`, "_blank");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Download Center</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {project?.name} &middot; {approved.length} approved assets
          </p>
        </div>
        <Button onClick={handleDownloadZip} disabled={approved.length === 0}>
          <FileArchive className="w-4 h-4 mr-2" />
          Download ZIP
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-lg" />
          ))}
        </div>
      ) : approved.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Download className="w-10 h-10 mx-auto mb-3 opacity-50" />
          <p>No approved assets yet. Go to the Review page to approve assets.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(grouped).map(([platform, items]) => (
            <Card key={platform} className="hover-elevate">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm capitalize">{platform.replace(/_/g, " ")}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {items.map((a) => {
                    const Icon = contentTypeIcons[a.contentType] || Type;
                    return (
                      <div
                        key={a.id}
                        className="flex items-center justify-between p-3 rounded-md hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <Icon className="w-4 h-4 text-muted-foreground" />
                          <div>
                            <div className="text-sm capitalize">{a.contentType}</div>
                            <div className="text-xs text-muted-foreground line-clamp-1 max-w-xs">
                              {a.textContent || a.fileUrl || "Media asset"}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-chart-3">
                            <Check className="w-3 h-3 inline mr-0.5" />
                            Approved
                          </span>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDownloadAsset(a.id)}
                          >
                            <Download className="w-4 h-4" />
                          </Button>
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
