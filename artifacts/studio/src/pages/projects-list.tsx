import { useState } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { useListProjects } from "@workspace/api-client-react";
import {
  FolderOpen,
  Search,
  Sparkles,
  ArrowRight,
  Instagram,
  Facebook,
  Linkedin,
  Twitter,
  Youtube,
  MessageCircle,
  PinIcon,
  Hash,
  Smartphone,
  Globe,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const platformIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  instagram: Instagram,
  facebook: Facebook,
  linkedin: Linkedin,
  twitter: Twitter,
  threads: Hash,
  tiktok: Smartphone,
  youtube_shorts: Youtube,
  pinterest: PinIcon,
  whatsapp: MessageCircle,
};

const platformColors: Record<string, string> = {
  instagram: "bg-gradient-to-tr from-pink-500 to-purple-600",
  facebook: "bg-blue-600",
  linkedin: "bg-blue-700",
  twitter: "bg-neutral-900",
  threads: "bg-neutral-900",
  tiktok: "bg-neutral-900",
  youtube_shorts: "bg-red-600",
  pinterest: "bg-red-700",
  whatsapp: "bg-green-600",
};

export default function ProjectsList() {
  const { data: projects, isLoading } = useListProjects();
  const [search, setSearch] = useState("");

  const filtered =
    projects?.filter((p) => {
      const q = search.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.productName.toLowerCase().includes(q) ||
        p.industry.toLowerCase().includes(q)
      );
    }) || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Projects</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Manage your content marketing campaigns</p>
        </div>
        <Link href="/projects/new">
          <Button size="sm">
            <Sparkles className="w-4 h-4 mr-2" />
            New Project
          </Button>
        </Link>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search projects..."
          className="pl-9"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-40 rounded-lg" />
          ))
        ) : filtered.length === 0 ? (
          <div className="col-span-full text-center py-16 text-muted-foreground">
            <FolderOpen className="w-10 h-10 mx-auto mb-3 opacity-50" />
            <p>No projects found. Create your first one.</p>
            <Link href="/projects/new">
              <Button className="mt-4" variant="outline">
                <Sparkles className="w-4 h-4 mr-2" />
                Create Project
              </Button>
            </Link>
          </div>
        ) : (
          filtered.map((p) => (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              <Link href={`/projects/${p.id}`}>
                <Card className="hover-elevate h-full cursor-pointer group">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <h3 className="font-semibold text-sm group-hover:text-primary transition-colors">
                          {p.name}
                        </h3>
                        <p className="text-xs text-muted-foreground">{p.productName}</p>
                      </div>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full capitalize ${
                          p.status === "completed"
                            ? "bg-chart-3/15 text-chart-3"
                            : p.status === "generating"
                            ? "bg-chart-4/15 text-chart-4"
                            : p.status === "failed"
                            ? "bg-chart-5/15 text-chart-5"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {p.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 mt-3 mb-2">
                      {p.id && (
                        <div className="flex gap-1">
                          {["instagram", "linkedin", "twitter", "tiktok"].map((plat) => {
                            const Icon = platformIcons[plat] || Globe;
                            return (
                              <div
                                key={plat}
                                className={`w-5 h-5 rounded-sm flex items-center justify-center ${platformColors[plat] || "bg-muted"}`}
                              >
                                <Icon className="w-3 h-3 text-white" />
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="capitalize">{p.industry}</span>
                      <span className="flex items-center gap-1">
                        {p.language}
                        <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
}
