"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Save, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

interface SettingsData {
  name: string;
  email: string;
  phone: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  yearsOfExperience: number | null;
  expectedSalary: string;
  preferredLocations: string;
  noticePeriod: string;
  coverLetterTemplate: string;
  whyCompanyAnswer: string;
  strengthsAnswer: string;
  perplexityApiKey: string;
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<SettingsData>({
    name: "",
    email: "",
    phone: "",
    linkedinUrl: "",
    githubUrl: "",
    portfolioUrl: "",
    yearsOfExperience: null,
    expectedSalary: "",
    preferredLocations: "",
    noticePeriod: "",
    coverLetterTemplate: "",
    whyCompanyAnswer: "",
    strengthsAnswer: "",
    perplexityApiKey: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  async function fetchSettings() {
    try {
      const res = await fetch("/api/settings");
      if (res.ok) {
        const data = await res.json();
        setSettings({
          name: data.name || "",
          email: data.email || "",
          phone: data.phone || "",
          linkedinUrl: data.linkedinUrl || "",
          githubUrl: data.githubUrl || "",
          portfolioUrl: data.portfolioUrl || "",
          yearsOfExperience: data.yearsOfExperience,
          expectedSalary: data.expectedSalary || "",
          preferredLocations: data.preferredLocations || "",
          noticePeriod: data.noticePeriod || "",
          coverLetterTemplate: data.coverLetterTemplate || "",
          whyCompanyAnswer: data.whyCompanyAnswer || "",
          strengthsAnswer: data.strengthsAnswer || "",
          perplexityApiKey: data.perplexityApiKey || "",
        });
      }
    } catch {
      /* first time — use defaults */
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        toast.success("Settings saved!");
      } else {
        toast.error("Failed to save settings");
      }
    } catch {
      toast.error("Failed to save settings");
    } finally {
      setSaving(false);
    }
  }

  const update = (key: keyof SettingsData, value: string | number) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-48 rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6"
    >
      <PageHeader title="Settings" description="Your profile and application preferences">
        <Button onClick={handleSave} disabled={saving}>
          {saving ? (
            <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="mr-2 h-3.5 w-3.5" />
          )}
          Save Settings
        </Button>
      </PageHeader>

      {/* Profile */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Profile Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label className="text-xs">Full Name</Label>
              <Input
                value={settings.name}
                onChange={(e) => update("name", e.target.value)}
                placeholder="John Doe"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Email</Label>
              <Input
                type="email"
                value={settings.email}
                onChange={(e) => update("email", e.target.value)}
                placeholder="john@example.com"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Phone</Label>
              <Input
                value={settings.phone}
                onChange={(e) => update("phone", e.target.value)}
                placeholder="+1 (555) 123-4567"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs">LinkedIn URL</Label>
              <Input
                value={settings.linkedinUrl}
                onChange={(e) => update("linkedinUrl", e.target.value)}
                placeholder="https://linkedin.com/in/johndoe"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs">GitHub URL</Label>
              <Input
                value={settings.githubUrl}
                onChange={(e) => update("githubUrl", e.target.value)}
                placeholder="https://github.com/johndoe"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Portfolio URL</Label>
              <Input
                value={settings.portfolioUrl}
                onChange={(e) => update("portfolioUrl", e.target.value)}
                placeholder="https://johndoe.dev"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Preferences */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Job Preferences</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label className="text-xs">Years of Experience</Label>
              <Input
                type="number"
                value={settings.yearsOfExperience ?? ""}
                onChange={(e) =>
                  update("yearsOfExperience", parseInt(e.target.value) || 0)
                }
                placeholder="5"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Expected Salary</Label>
              <Input
                value={settings.expectedSalary}
                onChange={(e) => update("expectedSalary", e.target.value)}
                placeholder="$120,000 - $150,000"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Preferred Locations</Label>
              <Input
                value={settings.preferredLocations}
                onChange={(e) =>
                  update("preferredLocations", e.target.value)
                }
                placeholder="Remote, San Francisco, New York"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Notice Period</Label>
              <Input
                value={settings.noticePeriod}
                onChange={(e) => update("noticePeriod", e.target.value)}
                placeholder="2 weeks"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Common Answers */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Common Application Answers</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label className="text-xs">Cover Letter Template</Label>
            <Textarea
              value={settings.coverLetterTemplate}
              onChange={(e) =>
                update("coverLetterTemplate", e.target.value)
              }
              placeholder="Dear Hiring Manager, I am writing to express..."
              rows={4}
            />
          </div>
          <div className="space-y-2">
            <Label className="text-xs">Why This Company?</Label>
            <Textarea
              value={settings.whyCompanyAnswer}
              onChange={(e) =>
                update("whyCompanyAnswer", e.target.value)
              }
              placeholder="I am drawn to {{company}} because..."
              rows={3}
            />
          </div>
          <div className="space-y-2">
            <Label className="text-xs">Your Strengths</Label>
            <Textarea
              value={settings.strengthsAnswer}
              onChange={(e) =>
                update("strengthsAnswer", e.target.value)
              }
              placeholder="My key strengths include..."
              rows={3}
            />
          </div>
        </CardContent>
      </Card>

      {/* API Keys */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">API Configuration</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <Label className="text-xs">Perplexity API Key</Label>
            <Input
              type="password"
              value={settings.perplexityApiKey}
              onChange={(e) => update("perplexityApiKey", e.target.value)}
              placeholder="pplx-..."
            />
            <p className="text-[10px] text-muted-foreground">
              Used for AI-powered resume parsing and job matching. Get a key at{" "}
              <a
                href="https://www.perplexity.ai/settings/api"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                perplexity.ai/settings/api
              </a>
            </p>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
