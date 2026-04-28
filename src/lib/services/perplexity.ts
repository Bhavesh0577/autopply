// Perplexity AI service for resume parsing and job matching
// Falls back to keyword-based extraction when API key is not set

const PERPLEXITY_API_URL = "https://api.perplexity.ai/chat/completions";
const PERPLEXITY_COOLDOWN_MS = 60_000;

let perplexityCooldownUntil = 0;
let hasLoggedRateLimit = false;

interface ParsedResume {
  skills: string[];
  experience: { years: number; summary: string };
  roleType: string;
  technologies: string[];
}

interface MatchAnalysis {
  score: number;
  missingSkills: string[];
  whyMatches: string;
  bestResumeId: string | null;
}

async function callPerplexity(
  prompt: string,
  apiKey: string
): Promise<string> {
  if (Date.now() < perplexityCooldownUntil) {
    throw new Error("Perplexity API is cooling down after a rate limit response");
  }

  const response = await fetch(PERPLEXITY_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "sonar",
      messages: [
        {
          role: "system",
          content:
            "You are a professional resume and job analysis AI. Always respond with valid JSON only, no markdown or extra text.",
        },
        { role: "user", content: prompt },
      ],
      max_tokens: 1500,
      temperature: 0.1,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    if (response.status === 429) {
      perplexityCooldownUntil = Date.now() + PERPLEXITY_COOLDOWN_MS;
    }
    throw new Error(`Perplexity API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || "";
}

// ----- Keyword-based fallback -----

const SKILL_KEYWORDS: Record<string, string[]> = {
  backend: [
    "node",
    "express",
    "django",
    "flask",
    "spring",
    "java",
    "python",
    "go",
    "golang",
    "rust",
    "ruby",
    "rails",
    "php",
    "laravel",
    "fastapi",
    "nestjs",
    "graphql",
    "rest",
    "api",
    "microservices",
    "sql",
    "postgresql",
    "mysql",
    "mongodb",
    "redis",
    "kafka",
    "rabbitmq",
    "docker",
    "kubernetes",
  ],
  frontend: [
    "react",
    "vue",
    "angular",
    "svelte",
    "next",
    "nuxt",
    "typescript",
    "javascript",
    "html",
    "css",
    "tailwind",
    "sass",
    "webpack",
    "vite",
    "redux",
    "zustand",
    "figma",
    "responsive",
    "ui",
    "ux",
    "component",
  ],
  fullstack: [
    "fullstack",
    "full-stack",
    "full stack",
    "mern",
    "mean",
    "lamp",
    "t3",
    "next.js",
    "remix",
  ],
  ai: [
    "machine learning",
    "ml",
    "deep learning",
    "ai",
    "artificial intelligence",
    "tensorflow",
    "pytorch",
    "nlp",
    "computer vision",
    "llm",
    "gpt",
    "transformers",
    "neural",
    "data science",
    "pandas",
    "numpy",
    "scikit",
    "hugging face",
    "langchain",
    "rag",
    "vector",
    "embeddings",
  ],
  devops: [
    "devops",
    "ci/cd",
    "jenkins",
    "github actions",
    "terraform",
    "ansible",
    "aws",
    "azure",
    "gcp",
    "cloud",
    "linux",
    "nginx",
    "monitoring",
    "prometheus",
    "grafana",
  ],
  data: [
    "data engineer",
    "etl",
    "spark",
    "hadoop",
    "airflow",
    "snowflake",
    "databricks",
    "bigquery",
    "data pipeline",
    "data warehouse",
    "dbt",
  ],
};

const ALL_TECH_KEYWORDS = [
  "javascript",
  "typescript",
  "python",
  "java",
  "go",
  "rust",
  "c++",
  "c#",
  "ruby",
  "php",
  "swift",
  "kotlin",
  "react",
  "vue",
  "angular",
  "svelte",
  "next.js",
  "node.js",
  "express",
  "django",
  "flask",
  "spring",
  "fastapi",
  "nestjs",
  "postgresql",
  "mysql",
  "mongodb",
  "redis",
  "elasticsearch",
  "docker",
  "kubernetes",
  "aws",
  "azure",
  "gcp",
  "terraform",
  "git",
  "linux",
  "graphql",
  "rest",
  "grpc",
  "kafka",
  "rabbitmq",
  "tensorflow",
  "pytorch",
  "pandas",
  "numpy",
  "tailwind",
  "sass",
  "webpack",
  "vite",
  "prisma",
  "drizzle",
  "supabase",
  "firebase",
  "vercel",
  "netlify",
  "figma",
  "playwright",
  "cypress",
  "jest",
  "vitest",
];

function extractSkillsFromText(text: string): string[] {
  const lower = text.toLowerCase();
  return ALL_TECH_KEYWORDS.filter((tech) => lower.includes(tech.toLowerCase()));
}

function detectRoleType(text: string): string {
  const lower = text.toLowerCase();
  const scores: Record<string, number> = {};

  for (const [role, keywords] of Object.entries(SKILL_KEYWORDS)) {
    scores[role] = keywords.filter((kw) => lower.includes(kw)).length;
  }

  const maxRole = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
  return maxRole && maxRole[1] > 0 ? maxRole[0] : "fullstack";
}

function extractYearsOfExperience(text: string): number {
  const patterns = [
    /(\d+)\+?\s*years?\s*(of)?\s*experience/i,
    /experience\s*:?\s*(\d+)\+?\s*years?/i,
    /(\d+)\+?\s*years?\s*(in|of|working)/i,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return parseInt(match[1], 10);
  }
  return 0;
}

// ----- Public API -----

export async function parseResume(
  text: string,
  apiKey?: string
): Promise<ParsedResume> {
  // Try Perplexity API first
  if (apiKey) {
    try {
      const prompt = `Analyze this resume text and extract the following information as JSON:
{
  "skills": ["list of technical and soft skills"],
  "experience": { "years": number, "summary": "brief summary of experience" },
  "roleType": "one of: backend, frontend, fullstack, ai, devops, data",
  "technologies": ["list of specific technologies, frameworks, and tools"]
}

Resume text:
${text.substring(0, 4000)}`;

      const result = await callPerplexity(prompt, apiKey);
      const cleaned = result.replace(/```json\n?|\n?```/g, "").trim();
      return JSON.parse(cleaned);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes("429") && !hasLoggedRateLimit) {
        hasLoggedRateLimit = true;
        console.warn("Perplexity rate limit hit. Falling back locally for 60 seconds.");
      } else if (!message.includes("429") && !message.includes("cooling down")) {
        console.error("Perplexity parsing failed, using fallback:", error);
      }
    }
  }

  // Keyword-based fallback
  const skills = extractSkillsFromText(text);
  const roleType = detectRoleType(text);
  const years = extractYearsOfExperience(text);

  return {
    skills,
    experience: {
      years,
      summary: `${years > 0 ? years + " years of" : "Professional"} experience in ${roleType} development`,
    },
    roleType,
    technologies: skills,
  };
}

export async function matchJobWithResume(
  jobDescription: string,
  resumeSkills: string[],
  resumeTechnologies: string[],
  resumeRoleType: string,
  resumeId: string,
  apiKey?: string
): Promise<MatchAnalysis> {
  // Try Perplexity API first
  if (apiKey) {
    try {
      const prompt = `Compare this job description with the candidate's profile and provide a match analysis as JSON:
{
  "score": number (0-100),
  "missingSkills": ["skills the candidate is missing"],
  "whyMatches": "brief explanation of why this is/isn't a good match"
}

Job Description:
${jobDescription.substring(0, 3000)}

Candidate Skills: ${resumeSkills.join(", ")}
Candidate Technologies: ${resumeTechnologies.join(", ")}
Candidate Role Type: ${resumeRoleType}`;

      const result = await callPerplexity(prompt, apiKey);
      const cleaned = result.replace(/```json\n?|\n?```/g, "").trim();
      const analysis = JSON.parse(cleaned);
      return { ...analysis, bestResumeId: resumeId };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes("429") && !hasLoggedRateLimit) {
        hasLoggedRateLimit = true;
        console.warn("Perplexity rate limit hit. Falling back locally for 60 seconds.");
      } else if (!message.includes("429") && !message.includes("cooling down")) {
        console.error("Perplexity matching failed, using fallback:", error);
      }
    }
  }

  // Keyword-based fallback
  const jobLower = jobDescription.toLowerCase();
  const jobTechsFound = ALL_TECH_KEYWORDS.filter((tech) =>
    jobLower.includes(tech.toLowerCase())
  );
  const matchingSkills = resumeSkills.filter((skill) =>
    jobLower.includes(skill.toLowerCase())
  );
  const matchingTech = resumeTechnologies.filter((tech) =>
    jobLower.includes(tech.toLowerCase())
  );
  const missingSkills = jobTechsFound.filter(
    (tech) =>
      !resumeSkills.some((s) => s.toLowerCase() === tech.toLowerCase()) &&
      !resumeTechnologies.some((t) => t.toLowerCase() === tech.toLowerCase())
  );

  const totalRelevant = jobTechsFound.length || 1;
  const matched = new Set([...matchingSkills, ...matchingTech]).size;
  const score = Math.min(100, Math.round((matched / totalRelevant) * 100));

  return {
    score,
    missingSkills,
    whyMatches:
      score >= 70
        ? `Strong match — ${matched} of ${totalRelevant} required skills found`
        : score >= 40
          ? `Partial match — has ${matched} of ${totalRelevant} required skills`
          : `Low match — only ${matched} of ${totalRelevant} required skills found`,
    bestResumeId: resumeId,
  };
}
