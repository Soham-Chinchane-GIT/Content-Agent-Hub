import { useState } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { useCreateProject } from "@/lib/api-hooks";
import {
  ChevronRight,
  ChevronLeft,
  Sparkles,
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
  Check,
  Image,
  Type,
  Clapperboard,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";

const industries = [
  "E-commerce", "SaaS", "Fashion", "Food & Beverage", "Health & Wellness",
  "Education", "Finance", "Real Estate", "Travel", "Technology",
  "Beauty", "Entertainment", "Sports", "Automotive", "Other",
];

const languages = [
  "English", "Spanish", "French", "German", "Portuguese", "Italian",
  "Dutch", "Russian", "Chinese", "Japanese", "Korean", "Arabic", "Hindi",
];

const brandTones = [
  "Professional", "Casual", "Playful", "Luxury", "Bold", "Friendly",
  "Authoritative", "Witty", "Empathetic", "Energetic", "Minimalist", "Innovative",
];

const marketingGoals = [
  "Brand Awareness", "Lead Generation", "Sales Conversion", "Engagement",
  "Community Building", "Product Launch", "Customer Retention", "Education",
];

const platforms = [
  { id: "instagram", label: "Instagram", icon: Instagram },
  { id: "facebook", label: "Facebook", icon: Facebook },
  { id: "whatsapp", label: "WhatsApp", icon: MessageCircle },
  { id: "linkedin", label: "LinkedIn", icon: Linkedin },
  { id: "twitter", label: "X (Twitter)", icon: Twitter },
  { id: "threads", label: "Threads", icon: Hash },
  { id: "tiktok", label: "TikTok", icon: Smartphone },
  { id: "youtube_shorts", label: "YouTube Shorts", icon: Youtube },
  { id: "pinterest", label: "Pinterest", icon: PinIcon },
];

const contentTypes = [
  { id: "caption", label: "Caption", icon: Type },
  { id: "hashtags", label: "Hashtags", icon: Hash },
  { id: "image", label: "Image", icon: Image },
  { id: "video", label: "Video", icon: Clapperboard },
];

const imageStyles = [
  "Realistic", "Cartoon", "Anime", "Aesthetic", "Minimalist", "Luxury",
  "Cinematic", "3D Render", "Watercolor", "Sketch", "Digital Art", "Product Photography",
];

const videoStyles = [
  "Realistic", "UGC Style", "Motion Graphics", "Explainer", "Cinematic",
  "Product Showcase", "Cartoon", "Animated", "AI Influencer Style",
];

const allSteps = [
  "Project Details",
  "Select Platforms",
  "Content Types",
  "Rendering Style",
  "Review & Generate",
];

export default function CreateProject() {
  const [, setLocation] = useLocation();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<Record<string, string>>({
    name: "",
    productName: "",
    productDescription: "",
    websiteUrl: "",
    industry: "",
    targetAudience: "",
    country: "",
    language: "",
    brandTone: "",
    marketingGoal: "",
    imageStyle: "",
    videoStyle: "",
  });
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([]);
  const [platformContentTypes, setPlatformContentTypes] = useState<Record<string, string[]>>({});

  const createProject = useCreateProject();

  const update = (key: string, val: string) => setForm((f) => ({ ...f, [key]: val }));

  const togglePlatform = (id: string) => {
    setSelectedPlatforms((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const toggleContentType = (platform: string, type: string) => {
    setPlatformContentTypes((prev) => {
      const types = prev[platform] || [];
      const next = types.includes(type)
        ? types.filter((t) => t !== type)
        : [...types, type];
      return { ...prev, [platform]: next };
    });
  };

  const handleCreate = async () => {
    const body = {
      ...form,
      websiteUrl: form.websiteUrl || undefined,
      imageStyle: form.imageStyle || undefined,
      videoStyle: form.videoStyle || undefined,
    };
    try {
      const result = await createProject.mutateAsync({ data: body as any });
      const projectId = result.id;
      // Set platforms
      if (selectedPlatforms.length > 0) {
        const platformsPayload = selectedPlatforms.map((p) => ({
          platform: p,
          contentTypes: platformContentTypes[p] || ["caption"],
        }));
        await fetch(`/api/projects/${projectId}/platforms`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ platforms: platformsPayload }),
        });
      }
      // Start AI generation
      await fetch(`/api/projects/${projectId}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ forceRegenerate: false }),
      });
      toast.success("Project created! AI agents are generating your content...");
      setLocation(`/projects/${projectId}`);
    } catch (e: any) {
      toast.error(e.message || "Failed to create project");
    }
  };

  const hasImageOrVideo = selectedPlatforms.some(
    (p) => (platformContentTypes[p] || []).some((t) => t === "image" || t === "video")
  );
  const steps = hasImageOrVideo ? allSteps : allSteps.filter((_, i) => i !== 3);
  const totalSteps = steps.length;

  const step1Valid = form.name && form.productName && form.productDescription && form.industry && form.targetAudience && form.country && form.language && form.brandTone && form.marketingGoal;
  const step2Valid = selectedPlatforms.length > 0;
  const step3Valid = selectedPlatforms.every((p) => (platformContentTypes[p]?.length || 0) > 0);
  const step4Valid = !hasImageOrVideo || !!(form.imageStyle || form.videoStyle);

  const stepValid = [step1Valid, step2Valid, step3Valid, step4Valid, true][step - 1];

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Create Project</h1>
        <p className="text-muted-foreground text-sm mt-0.5">
          Step {step} of {totalSteps}: {steps[step - 1]}
        </p>
      </div>

      <div className="flex items-center gap-2">
        {steps.map((s, i) => (
          <div key={s} className="flex items-center gap-2">
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold ${
                i + 1 < step ? "bg-primary text-primary-foreground" : i + 1 === step ? "bg-primary/20 text-primary border border-primary/40" : "bg-muted text-muted-foreground"
              }`}
            >
              {i + 1 < step ? <Check className="w-3.5 h-3.5" /> : i + 1}
            </div>
            {i < steps.length - 1 && (
              <div className={`w-8 h-0.5 rounded ${i + 1 < step ? "bg-primary" : "bg-muted"}`} />
            )}
          </div>
        ))}
      </div>

      <motion.div
        key={step}
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.25 }}
        className="space-y-4"
      >
        {/* Step 1: Project Details */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Project Name</Label>
                <Input value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="Summer Campaign 2026" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Product Name</Label>
                <Input value={form.productName} onChange={(e) => update("productName", e.target.value)} placeholder="Organic Glow Serum" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Product Description</Label>
              <Textarea value={form.productDescription} onChange={(e) => update("productDescription", e.target.value)} placeholder="Describe your product..." rows={3} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Website URL (Optional)</Label>
              <Input value={form.websiteUrl} onChange={(e) => update("websiteUrl", e.target.value)} placeholder="https://example.com" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Industry</Label>
                <Select value={form.industry} onValueChange={(v) => update("industry", v)}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {industries.map((i) => (
                      <SelectItem key={i} value={i}>{i}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Language</Label>
                <Select value={form.language} onValueChange={(v) => update("language", v)}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {languages.map((i) => (
                      <SelectItem key={i} value={i}>{i}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Target Audience</Label>
              <Input value={form.targetAudience} onChange={(e) => update("targetAudience", e.target.value)} placeholder="Women 25-40 interested in skincare" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Country</Label>
              <Input value={form.country} onChange={(e) => update("country", e.target.value)} placeholder="United States" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Brand Tone</Label>
                <Select value={form.brandTone} onValueChange={(v) => update("brandTone", v)}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {brandTones.map((i) => (
                      <SelectItem key={i} value={i}>{i}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Marketing Goal</Label>
                <Select value={form.marketingGoal} onValueChange={(v) => update("marketingGoal", v)}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {marketingGoals.map((i) => (
                      <SelectItem key={i} value={i}>{i}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Select Platforms */}
        {step === 2 && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Select the platforms you want to target</p>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {platforms.map((p) => {
                const Icon = p.icon;
                const selected = selectedPlatforms.includes(p.id);
                return (
                  <Card
                    key={p.id}
                    onClick={() => togglePlatform(p.id)}
                    className={`cursor-pointer hover-elevate transition-all ${selected ? "border-primary bg-primary/5" : ""}`}
                  >
                    <CardContent className="p-4 flex items-center gap-3">
                      <Icon className="w-5 h-5" />
                      <span className="text-sm font-medium">{p.label}</span>
                      {selected && <Check className="w-4 h-4 text-primary ml-auto" />}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 3: Content Types per Platform */}
        {step === 3 && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Choose content types for each selected platform
            </p>
            {selectedPlatforms.map((platId) => {
              const plat = platforms.find((p) => p.id === platId);
              const Icon = plat?.icon || Globe;
              const selected = platformContentTypes[platId] || [];
              return (
                <div key={platId} className="border border-border rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Icon className="w-4 h-4" />
                    <span className="font-medium text-sm">{plat?.label}</span>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {contentTypes.map((ct) => {
                      const CtIcon = ct.icon;
                      const isActive = selected.includes(ct.id);
                      return (
                        <div
                          key={ct.id}
                          onClick={() => toggleContentType(platId, ct.id)}
                          className={`flex items-center gap-2 px-3 py-2 rounded-md cursor-pointer text-sm border transition-colors ${
                            isActive ? "border-primary bg-primary/5 text-primary" : "border-border hover:bg-muted"
                          }`}
                        >
                          <CtIcon className="w-3.5 h-3.5" />
                          {ct.label}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Step 4: Rendering Style (only when image or video selected) */}
        {step === 4 && hasImageOrVideo && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-xs">Image Style</Label>
              <div className="flex flex-wrap gap-2">
                {imageStyles.map((s) => {
                  const active = form.imageStyle === s;
                  return (
                    <button
                      key={s}
                      onClick={() => update("imageStyle", active ? "" : s)}
                      className={`px-3 py-1.5 rounded-md text-sm border transition-colors ${
                        active ? "border-primary bg-primary/5 text-primary" : "border-border hover:bg-muted"
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Video Style</Label>
              <div className="flex flex-wrap gap-2">
                {videoStyles.map((s) => {
                  const active = form.videoStyle === s;
                  return (
                    <button
                      key={s}
                      onClick={() => update("videoStyle", active ? "" : s)}
                      className={`px-3 py-1.5 rounded-md text-sm border transition-colors ${
                        active ? "border-primary bg-primary/5 text-primary" : "border-border hover:bg-muted"
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Step 5: Review & Generate */}
        {step === 5 && (
          <div className="space-y-4">
            <div className="bg-muted/50 rounded-lg p-4 space-y-3">
              <h3 className="font-semibold text-sm">Project Summary</h3>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div><span className="text-muted-foreground">Name:</span> {form.name}</div>
                <div><span className="text-muted-foreground">Product:</span> {form.productName}</div>
                <div><span className="text-muted-foreground">Industry:</span> {form.industry}</div>
                <div><span className="text-muted-foreground">Language:</span> {form.language}</div>
                <div><span className="text-muted-foreground">Tone:</span> {form.brandTone}</div>
                <div><span className="text-muted-foreground">Goal:</span> {form.marketingGoal}</div>
                <div className="col-span-2"><span className="text-muted-foreground">Platforms:</span> {selectedPlatforms.map((p) => platforms.find((pl) => pl.id === p)?.label).join(", ")}</div>
                <div className="col-span-2"><span className="text-muted-foreground">Image Style:</span> {form.imageStyle || "Not set"}</div>
                <div className="col-span-2"><span className="text-muted-foreground">Video Style:</span> {form.videoStyle || "Not set"}</div>
              </div>
            </div>
            <Button
              onClick={handleCreate}
              disabled={createProject.isPending}
              className="w-full"
              size="lg"
            >
              <Sparkles className="w-5 h-5 mr-2" />
              {createProject.isPending ? "Creating..." : "Generate Content"}
            </Button>
          </div>
        )}
      </motion.div>

      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          onClick={() => setStep((s) => Math.max(1, s - 1))}
          disabled={step === 1}
        >
          <ChevronLeft className="w-4 h-4 mr-1" />
          Back
        </Button>
        {step < totalSteps && (
          <Button onClick={() => setStep((s) => Math.min(totalSteps, s + 1))} disabled={!stepValid}>
            Next
            <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        )}
      </div>
    </div>
  );
}
