// Smart resume selection service
// Matches job descriptions to the most appropriate resume based on role keywords

interface ResumeCandidate {
  id: string;
  name: string;
  roleType: string | null;
  skills: string[];
  technologies: string[];
}

const ROLE_KEYWORDS: Record<string, string[]> = {
  backend: [
    "backend",
    "back-end",
    "back end",
    "server",
    "api",
    "microservices",
    "node.js",
    "express",
    "django",
    "spring",
    "java developer",
    "python developer",
    "go developer",
  ],
  frontend: [
    "frontend",
    "front-end",
    "front end",
    "ui developer",
    "react developer",
    "vue developer",
    "angular developer",
    "web developer",
    "ui/ux",
  ],
  fullstack: [
    "fullstack",
    "full-stack",
    "full stack",
    "mern",
    "mean",
    "software engineer",
    "web developer",
  ],
  ai: [
    "machine learning",
    "ml engineer",
    "ai engineer",
    "data scientist",
    "deep learning",
    "nlp",
    "computer vision",
    "llm",
    "ai/ml",
    "ml ops",
  ],
  devops: [
    "devops",
    "sre",
    "site reliability",
    "cloud engineer",
    "infrastructure",
    "platform engineer",
    "ci/cd",
  ],
  data: [
    "data engineer",
    "data analyst",
    "analytics",
    "etl",
    "data pipeline",
    "business intelligence",
    "bi developer",
  ],
};

export function selectBestResume<T extends ResumeCandidate>(
  jobTitle: string,
  jobDescription: string,
  resumes: T[]
): T | null {
  if (resumes.length === 0) return null;
  if (resumes.length === 1) return resumes[0];

  const combined = `${jobTitle} ${jobDescription}`.toLowerCase();

  // Score each resume against the job
  const scored = resumes.map((resume) => {
    let score = 0;

    // 1. Direct role type match (strongest signal)
    if (resume.roleType) {
      const roleKeywords = ROLE_KEYWORDS[resume.roleType] || [];
      const roleMatches = roleKeywords.filter((kw) =>
        combined.includes(kw)
      ).length;
      score += roleMatches * 10;
    }

    // 2. Skills overlap
    const skillMatches = resume.skills.filter((skill) =>
      combined.includes(skill.toLowerCase())
    ).length;
    score += skillMatches * 3;

    // 3. Technology overlap
    const techMatches = resume.technologies.filter((tech) =>
      combined.includes(tech.toLowerCase())
    ).length;
    score += techMatches * 2;

    // 4. Resume name keyword match (e.g., "Backend Resume" for backend jobs)
    const resumeNameLower = resume.name.toLowerCase();
    for (const [role, keywords] of Object.entries(ROLE_KEYWORDS)) {
      const jobMatchesRole = keywords.some((kw) => combined.includes(kw));
      if (jobMatchesRole && resumeNameLower.includes(role)) {
        score += 15; // Strong bonus for name match
      }
    }

    return { resume, score };
  });

  // Sort by score descending
  scored.sort((a, b) => b.score - a.score);
  return scored[0].resume;
}
