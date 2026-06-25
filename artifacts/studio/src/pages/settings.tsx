import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Zap, Database, Shield, Globe, Cpu, Layers } from "lucide-react";

const settingsSections = [
  {
    icon: Cpu,
    title: "AI Models",
    description: "Configure text generation and image models. Currently using OpenRouter for unified model access.",
    status: "Active",
  },
  {
    icon: Database,
    title: "Storage",
    description: "Project assets and metadata are stored in PostgreSQL with file references for generated media.",
    status: "Healthy",
  },
  {
    icon: Shield,
    title: "Security",
    description: "Rate limiting, input validation, and safe prompt engineering are enabled.",
    status: "Enabled",
  },
  {
    icon: Globe,
    title: "Multi-language",
    description: "Content generation supports 13 languages with per-project language configuration.",
    status: "13 languages",
  },
  {
    icon: Layers,
    title: "Multi-Agent Pipeline",
    description: "8 specialized agents: Product Understanding, Strategy, Caption, Hashtag, Creative Director, Image Generation, Video Generation, Quality Review.",
    status: "8 agents",
  },
  {
    icon: Zap,
    title: "Token Optimization",
    description: "Shared campaign context, prompt templates, and context caching minimize API usage.",
    status: "Enabled",
  },
];

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground text-sm mt-0.5">Studio configuration and system info</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {settingsSections.map((s) => (
          <Card key={s.title} className="hover-elevate">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <s.icon className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium text-sm">{s.title}</h3>
                    <Badge variant="secondary" className="text-xs">{s.status}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{s.description}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
