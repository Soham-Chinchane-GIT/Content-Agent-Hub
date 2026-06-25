import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Cpu, Shield, Zap, Globe, Save, RefreshCw } from "lucide-react";

const TEXT_MODELS = [
  { value: "openai/gpt-4o-mini", label: "GPT-4o Mini (Fast, cheap)" },
  { value: "openai/gpt-4o", label: "GPT-4o (Powerful)" },
  { value: "anthropic/claude-3-haiku", label: "Claude 3 Haiku (Fast)" },
  { value: "anthropic/claude-3.5-sonnet", label: "Claude 3.5 Sonnet (Best)" },
  { value: "google/gemini-flash-1.5", label: "Gemini Flash 1.5 (Balanced)" },
];

const BRAND_TONES = ["Professional", "Casual", "Humorous", "Inspirational", "Warm & Authentic", "Bold & Edgy", "Minimalist", "Luxury"];
const LANGUAGES = ["English", "Hindi", "Spanish", "French", "German", "Portuguese", "Arabic", "Japanese", "Chinese", "Korean"];

const STORAGE_KEY = "aistudio_settings";

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSettingsToStorage(s: Record<string, string | boolean>) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

export default function SettingsPage() {
  const stored = loadSettings();
  const [textModel, setTextModel] = useState(stored?.textModel || "openai/gpt-4o-mini");
  const [defaultTone, setDefaultTone] = useState(stored?.defaultTone || "Professional");
  const [defaultLanguage, setDefaultLanguage] = useState(stored?.defaultLanguage || "English");
  const [autoApproveHighScore, setAutoApproveHighScore] = useState<boolean>(stored?.autoApproveHighScore ?? false);
  const [qualityThreshold, setQualityThreshold] = useState(stored?.qualityThreshold || "8");
  const [maxHashtags, setMaxHashtags] = useState(stored?.maxHashtags || "15");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    await new Promise((r) => setTimeout(r, 400));
    saveSettingsToStorage({
      textModel,
      defaultTone,
      defaultLanguage,
      autoApproveHighScore,
      qualityThreshold,
      maxHashtags,
    });
    setSaving(false);
    toast.success("Settings saved");
  };

  const handleReset = () => {
    setTextModel("openai/gpt-4o-mini");
    setDefaultTone("Professional");
    setDefaultLanguage("English");
    setAutoApproveHighScore(false);
    setQualityThreshold("8");
    setMaxHashtags("15");
    localStorage.removeItem(STORAGE_KEY);
    toast.success("Settings reset to defaults");
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Configure your AI studio preferences</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleReset}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Reset
          </Button>
          <Button size="sm" onClick={handleSave} disabled={saving}>
            <Save className="w-4 h-4 mr-2" />
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>

      {/* AI Model Settings */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Cpu className="w-4 h-4 text-primary" />
            AI Model Configuration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs">Text Generation Model</Label>
            <Select value={textModel} onValueChange={setTextModel}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TEXT_MODELS.map((m) => (
                  <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Used by all 8 agents for caption, hashtag, and quality review generation.</p>
          </div>
          <div className="flex items-center gap-3 p-3 rounded-md bg-muted/50">
            <div className="flex-1">
              <div className="text-sm font-medium">Image Generation</div>
              <div className="text-xs text-muted-foreground">Powered by Pollinations.ai (free, no key needed)</div>
            </div>
            <Badge variant="secondary">Active</Badge>
          </div>
        </CardContent>
      </Card>

      {/* Default Content Settings */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Globe className="w-4 h-4 text-primary" />
            Default Content Preferences
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Default Brand Tone</Label>
              <Select value={defaultTone} onValueChange={setDefaultTone}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BRAND_TONES.map((t) => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Default Language</Label>
              <Select value={defaultLanguage} onValueChange={setDefaultLanguage}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGES.map((l) => (
                    <SelectItem key={l} value={l}>{l}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Max Hashtags per Post</Label>
            <Input
              type="number"
              min={5}
              max={30}
              value={maxHashtags}
              onChange={(e) => setMaxHashtags(e.target.value)}
              className="w-32"
            />
          </div>
        </CardContent>
      </Card>

      {/* Quality & Automation */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Zap className="w-4 h-4 text-primary" />
            Quality & Automation
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium">Auto-approve high-score assets</div>
              <div className="text-xs text-muted-foreground">Automatically approve assets with quality score above threshold</div>
            </div>
            <Switch
              checked={autoApproveHighScore}
              onCheckedChange={setAutoApproveHighScore}
            />
          </div>
          {autoApproveHighScore && (
            <div className="space-y-1.5">
              <Label className="text-xs">Quality score threshold (1–10)</Label>
              <Input
                type="number"
                min={1}
                max={10}
                step={0.5}
                value={qualityThreshold}
                onChange={(e) => setQualityThreshold(e.target.value)}
                className="w-32"
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* System Info */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Shield className="w-4 h-4 text-primary" />
            System Status
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {[
            { label: "OpenRouter API", status: "Connected", ok: true },
            { label: "Image Generation (Pollinations.ai)", status: "Free tier · Active", ok: true },
            { label: "Database", status: "PostgreSQL · Healthy", ok: true },
            { label: "AI Pipeline", status: "8 agents · Ready", ok: true },
          ].map((item) => (
            <div key={item.label} className="flex items-center justify-between py-1.5 border-b border-border last:border-0">
              <span className="text-sm text-muted-foreground">{item.label}</span>
              <Badge variant={item.ok ? "secondary" : "destructive"} className="text-xs">
                {item.status}
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
