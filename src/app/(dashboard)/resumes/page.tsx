"use client";

import { useEffect, useState, useRef } from "react";
import { motion } from "framer-motion";
import {
  Upload,
  FileText,
  Trash2,
  RefreshCw,
  Loader2,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";

interface Resume {
  id: string;
  name: string;
  fileName: string;
  fileType: string;
  roleType: string | null;
  skills: string | null;
  technologies: string | null;
  parsedAt: string | null;
  createdAt: string;
}

export default function ResumesPage() {
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [parsing, setParsing] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [resumeName, setResumeName] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchResumes();
  }, []);

  async function fetchResumes() {
    try {
      const res = await fetch("/api/resumes");
      if (res.ok) setResumes(await res.json());
    } catch {
      toast.error("Failed to load resumes");
    } finally {
      setLoading(false);
    }
  }

  async function handleUpload() {
    if (!selectedFile || !resumeName.trim()) {
      toast.error("Please provide a name and select a file");
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("name", resumeName.trim());

      const res = await fetch("/api/resumes", {
        method: "POST",
        body: formData,
      });
      if (res.ok) {
        toast.success("Resume uploaded!");
        setDialogOpen(false);
        setResumeName("");
        setSelectedFile(null);
        fetchResumes();
      } else {
        const err = await res.json();
        toast.error(err.error || "Upload failed");
      }
    } catch {
      toast.error("Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function handleParse(id: string) {
    setParsing(id);
    try {
      const res = await fetch(`/api/resumes/${id}/parse`, { method: "POST" });
      if (res.ok) {
        toast.success("Resume parsed successfully!");
        fetchResumes();
      } else {
        toast.error("Parsing failed");
      }
    } catch {
      toast.error("Parsing failed");
    } finally {
      setParsing(null);
    }
  }

  async function handleDelete(id: string) {
    try {
      await fetch(`/api/resumes/${id}`, { method: "DELETE" });
      toast.success("Resume deleted");
      fetchResumes();
    } catch {
      toast.error("Failed to delete");
    }
  }

  const parseSkills = (s: string | null) => {
    if (!s) return [];
    try { return JSON.parse(s); } catch { return []; }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Resumes" description="Manage your resumes for different roles">
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Upload className="mr-2 h-3.5 w-3.5" />
              Upload Resume
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Upload Resume</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div className="space-y-2">
                <Label>Resume Name</Label>
                <Input
                  placeholder="e.g. Backend Resume, Frontend Resume"
                  value={resumeName}
                  onChange={(e) => setResumeName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>File (PDF or DOCX)</Label>
                <div
                  onClick={() => fileRef.current?.click()}
                  className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-border p-8 transition-colors hover:border-primary/50 hover:bg-primary/5"
                >
                  {selectedFile ? (
                    <div className="flex items-center gap-2">
                      <FileText className="h-5 w-5 text-primary" />
                      <span className="text-sm">{selectedFile.name}</span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedFile(null);
                        }}
                      >
                        <X className="h-4 w-4 text-muted-foreground" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <Upload className="h-8 w-8 text-muted-foreground mb-2" />
                      <p className="text-sm text-muted-foreground">
                        Click to upload or drag and drop
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        PDF, DOCX up to 10MB
                      </p>
                    </>
                  )}
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  className="hidden"
                  onChange={(e) =>
                    setSelectedFile(e.target.files?.[0] || null)
                  }
                />
              </div>
              <Button
                onClick={handleUpload}
                disabled={uploading}
                className="w-full"
              >
                {uploading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Upload Resume
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </PageHeader>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-48 rounded-xl" />
          ))}
        </div>
      ) : resumes.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <FileText className="h-10 w-10 text-muted-foreground mb-3" />
            <p className="text-sm font-medium">No resumes yet</p>
            <p className="text-xs text-muted-foreground mt-1">
              Upload your first resume to get started
            </p>
          </CardContent>
        </Card>
      ) : (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {resumes.map((resume, idx) => {
            const skills = parseSkills(resume.skills);
            const techs = parseSkills(resume.technologies);
            return (
              <motion.div
                key={resume.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
              >
                <Card className="h-full transition-all hover:border-primary/30">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-sm">{resume.name}</CardTitle>
                        <p className="text-[10px] text-muted-foreground mt-0.5">
                          {resume.fileName}
                        </p>
                      </div>
                      {resume.roleType && (
                        <Badge variant="outline" className="text-[9px] capitalize">
                          {resume.roleType}
                        </Badge>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {skills.length > 0 && (
                      <div>
                        <p className="text-[10px] text-muted-foreground mb-1">
                          Skills
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {skills.slice(0, 8).map((skill: string) => (
                            <Badge
                              key={skill}
                              variant="secondary"
                              className="text-[9px]"
                            >
                              {skill}
                            </Badge>
                          ))}
                          {skills.length > 8 && (
                            <Badge variant="secondary" className="text-[9px]">
                              +{skills.length - 8}
                            </Badge>
                          )}
                        </div>
                      </div>
                    )}

                    {!resume.parsedAt && (
                      <p className="text-[10px] text-amber-400">
                        ⚠ Not parsed yet — click Parse to extract skills
                      </p>
                    )}

                    <div className="flex gap-2 pt-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleParse(resume.id)}
                        disabled={parsing === resume.id}
                        className="flex-1"
                      >
                        {parsing === resume.id ? (
                          <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                        ) : (
                          <RefreshCw className="mr-1 h-3 w-3" />
                        )}
                        Parse
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => handleDelete(resume.id)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </motion.div>
      )}
    </div>
  );
}
