import type { Browser, Page } from "puppeteer-core";

export interface AutoApplyResult {
  success: boolean;
  status:
    | "submitted"
    | "submitted_unconfirmed"
    | "prefilled"
    | "skipped"
    | "login_required"
    | "blocked"
    | "error";
  message: string;
  logs: string[];
  screenshotUrl?: string;
  finalUrl?: string;
}

interface UserSettings {
  name?: string;
  email?: string;
  phone?: string;
  linkedinUrl?: string;
  githubUrl?: string;
  portfolioUrl?: string;
  yearsOfExperience?: number;
  coverLetterTemplate?: string;
}

function splitName(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  return {
    firstName: parts[0] || "",
    lastName: parts.slice(1).join(" "),
  };
}

async function getBrowser(): Promise<Browser> {
  const puppeteer = await import("puppeteer-core");

  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const chromium = (await import("@sparticuz/chromium")).default as any;
    return puppeteer.default.launch({
      args: chromium.args,
      defaultViewport: { width: 1280, height: 800 },
      executablePath: await chromium.executablePath(),
      headless: true,
    });
  }

  const possiblePaths = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium-browser",
  ];

  let executablePath: string | undefined;
  for (const candidate of possiblePaths) {
    try {
      const fs = await import("fs");
      if (fs.existsSync(candidate)) {
        executablePath = candidate;
        break;
      }
    } catch {
      continue;
    }
  }

  return puppeteer.default.launch({
    headless: process.env.AUTO_APPLY_HEADLESS === "false" ? false : true,
    executablePath,
    userDataDir: process.env.AUTO_APPLY_CHROME_USER_DATA_DIR || undefined,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });
}

async function tryFillField(
  page: Page,
  selectors: string[],
  value: string,
  logs: string[]
): Promise<boolean> {
  for (const selector of selectors) {
    try {
      const element = await page.$(selector);
      if (element) {
        await element.click({ count: 3 });
        await element.type(value, { delay: 20 });
        logs.push(`Filled field: ${selector}`);
        return true;
      }
    } catch {
      continue;
    }
  }
  return false;
}

async function clickByText(
  page: Page,
  tagNames: string[],
  phrases: string[],
  logs: string[]
): Promise<boolean> {
  const clicked = await page.evaluate(
    ({ tagNames, phrases }) => {
      const candidates = Array.from(
        document.querySelectorAll(tagNames.join(","))
      ) as HTMLElement[];
      const target = candidates.find((element) => {
        const text = (element.innerText || element.textContent || "").toLowerCase();
        return phrases.some((phrase) => text.includes(phrase.toLowerCase()));
      });
      if (!target) return "";
      target.click();
      return target.outerHTML.slice(0, 160);
    },
    { tagNames, phrases }
  );

  if (clicked) {
    logs.push(`Clicked text match: ${clicked}`);
    return true;
  }

  return false;
}

async function findClickableHref(
  page: Page,
  selectors: string[],
  phrases: string[]
): Promise<string | null> {
  for (const selector of selectors) {
    const href = await page
      .$eval(selector, (element) => {
        const anchor = element.closest("a") || element;
        return anchor instanceof HTMLAnchorElement ? anchor.href : "";
      })
      .catch(() => "");

    if (href) return href;
  }

  return page.evaluate((phrases) => {
    const candidates = Array.from(document.querySelectorAll("a, button")) as HTMLElement[];
    const target = candidates.find((element) => {
      const text = (element.innerText || element.textContent || "").toLowerCase();
      return phrases.some((phrase) => text.includes(phrase.toLowerCase()));
    });

    if (!target) return null;
    const anchor = target.closest("a") || target;
    return anchor instanceof HTMLAnchorElement ? anchor.href : null;
  }, phrases);
}

async function navigateToApplyTarget(
  page: Page,
  selectors: string[],
  phrases: string[],
  logs: string[]
): Promise<Page | null> {
  const href = await findClickableHref(page, selectors, phrases);
  if (href) {
    logs.push(`Following apply link: ${href}`);
    const response = await page.goto(href, {
      waitUntil: "domcontentloaded",
      timeout: 20_000,
    });
    await new Promise((resolve) => setTimeout(resolve, 2500));
    logs.push(`Arrived at: ${page.url()} (${response?.status() || "unknown"})`);
    return page;
  }

  const beforePages = await page.browser().pages();
  const clicked = await clickByText(page, ["button", "a"], phrases, logs);
  if (!clicked) return null;

  await new Promise((resolve) => setTimeout(resolve, 2500));
  const afterPages = await page.browser().pages();
  const popup = afterPages.find((candidate) => !beforePages.includes(candidate));
  if (popup) {
    await popup.bringToFront();
    logs.push(`Apply opened in a new tab: ${popup.url()}`);
    return popup;
  }

  logs.push(`Apply click stayed on: ${page.url()}`);
  return page;
}

async function isAuthWall(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const bodyText = document.body.innerText.toLowerCase();
    const url = location.href.toLowerCase();
    const strongAuthSignals = [
      "continue with google",
      "continue with linkedin",
      "create account",
      "verify you are human",
      "captcha",
      "one-time password",
      "magic link",
    ];
    const authUrlSignals = ["login", "signin", "sign-in", "auth", "oauth"];

    const hasPassword = Boolean(document.querySelector('input[type="password"]'));
    const hasResumeUpload = Boolean(document.querySelector('input[type="file"]'));
    const hasSubmitApplicationText = bodyText.includes("submit application");
    const hasApplyText =
      bodyText.includes("apply for this job") || bodyText.includes("application form");
    const hasGenericLoginText =
      bodyText.includes("sign in") || bodyText.includes("log in") || bodyText.includes("login");

    if (hasResumeUpload || hasSubmitApplicationText || hasApplyText) return false;
    if (strongAuthSignals.some((signal) => bodyText.includes(signal))) return true;
    if (authUrlSignals.some((signal) => url.includes(signal))) return true;
    return hasPassword && hasGenericLoginText;
  });
}

async function isAntiBotWall(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const bodyText = document.body.innerText.toLowerCase();
    const url = location.href.toLowerCase();
    const signals = [
      "suspicious behaviour",
      "suspicious behavior",
      "unusual behaviour",
      "unusual behavior",
      "detected suspicious",
      "systems have detected",
      "blocked this request",
      "access denied",
      "request blocked",
      "using a vpn",
      "company internet gateway",
    ];

    return (
      url.includes("adzuna") &&
      signals.some((signal) => bodyText.includes(signal))
    );
  });
}

async function detectFormComplexity(page: Page): Promise<"easy" | "complex"> {
  const formFields = await page.$$("input, select, textarea");
  const hasNextStep = await page.evaluate(() =>
    Array.from(document.querySelectorAll("button, a")).some((element) => {
      const text = (element.textContent || "").toLowerCase();
      return text.includes("next") || text.includes("continue");
    })
  );

  if (formFields.length > 18 || hasNextStep) return "complex";
  return "easy";
}

async function hasSubmissionConfirmation(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const bodyText = document.body.innerText.toLowerCase();
    const url = location.href.toLowerCase();
    const successSignals = [
      "application submitted",
      "application received",
      "application complete",
      "thanks for applying",
      "thank you for applying",
      "thank you for your application",
      "we received your application",
      "your application has been submitted",
      "successfully submitted",
      "confirmation email",
    ];

    const errorSignals = [
      "required field",
      "is required",
      "please complete",
      "please fill",
      "invalid email",
      "upload a resume",
      "there was an error",
      "could not submit",
    ];

    if (errorSignals.some((signal) => bodyText.includes(signal))) return false;
    return (
      successSignals.some((signal) => bodyText.includes(signal)) ||
      url.includes("thank") ||
      url.includes("success") ||
      url.includes("confirmation")
    );
  });
}

export async function autoApply(
  jobUrl: string,
  settings: UserSettings,
  resumeBuffer?: Buffer
): Promise<AutoApplyResult> {
  const logs: string[] = [];
  let browser: Browser | null = null;

  try {
    logs.push(`Starting auto-apply for: ${jobUrl}`);

    if (!settings.name || !settings.email) {
      logs.push("Missing name or email in Settings");
      return {
        success: true,
        status: "skipped",
        message:
          "Auto-apply skipped because Settings must include at least full name and email.",
        logs,
      };
    }

    browser = await getBrowser();
    let page = await browser.newPage();

    page.setDefaultTimeout(10_000);
    await page.setViewport({ width: 1280, height: 900 });

    logs.push("Opening job page...");
    await page.goto(jobUrl, { waitUntil: "domcontentloaded", timeout: 20_000 });
    await new Promise((resolve) => setTimeout(resolve, 2000));

    if (await isAntiBotWall(page)) {
      logs.push("Anti-bot protection blocked this request");
      return {
        success: true,
        status: "blocked",
        message:
          "The job site blocked automated access. This provider should be used for discovery only; apply from a normal browser session.",
        logs,
        finalUrl: page.url(),
      };
    }

    const applySelectors = [
      'a[href*="apply"]',
      'a[href*="/l/"]',
      '[data-automation="apply"]',
      ".apply-button",
      ".apply_button",
      "#apply-button",
    ];

    const hasApplicationFields =
      (await page.$('input[type="file"], input[type="email"], textarea')) !== null;

    if (!hasApplicationFields) {
      const applyPage = await navigateToApplyTarget(
        page,
        applySelectors,
        ["Easy Apply", "Apply Now", "Apply for this job", "Apply"],
        logs
      );

      if (!applyPage) {
        logs.push("Could not find an apply button or application form");
        return {
          success: true,
          status: "prefilled",
          message: "Could not find apply button. Open the link to apply manually.",
          logs,
          finalUrl: page.url(),
        };
      }

      page = applyPage;
    }

    if (await isAntiBotWall(page)) {
      logs.push("Anti-bot protection blocked this request");
      return {
        success: true,
        status: "blocked",
        message:
          "The job site blocked automated access. This provider should be used for discovery only; apply from a normal browser session.",
        logs,
        finalUrl: page.url(),
      };
    }

    if (await isAuthWall(page)) {
      logs.push("Login or verification wall detected");
      return {
        success: true,
        status: "login_required",
        message:
          "This job requires login or human verification. Use a signed-in Chrome profile via AUTO_APPLY_CHROME_USER_DATA_DIR, then rerun the agent.",
        logs,
        finalUrl: page.url(),
      };
    }

    const complexity = await detectFormComplexity(page);
    if (complexity === "complex") {
      logs.push("Complex or multi-step form detected");
      return {
        success: true,
        status: "skipped",
        message:
          "Complex multi-step form detected. Please apply manually via the final URL.",
        logs,
        finalUrl: page.url(),
      };
    }

    logs.push("Filling application form...");
    const { firstName, lastName } = splitName(settings.name);

    if (firstName) {
      await tryFillField(
        page,
        [
          'input[name*="first" i]',
          'input[placeholder*="first" i]',
          'input[id*="first" i]',
          'input[aria-label*="first" i]',
          "#first_name",
          "#firstName",
        ],
        firstName,
        logs
      );
    }

    if (lastName) {
      await tryFillField(
        page,
        [
          'input[name*="last" i]',
          'input[placeholder*="last" i]',
          'input[id*="last" i]',
          'input[aria-label*="last" i]',
          "#last_name",
          "#lastName",
        ],
        lastName,
        logs
      );
    }

    if (settings.name) {
      await tryFillField(
        page,
        [
          'input[name*="name" i]',
          'input[placeholder*="name" i]',
          'input[id*="name" i]',
          'input[aria-label*="name" i]',
          "#name",
          "#fullName",
          "#applicant_name",
          "#candidate_name",
        ],
        settings.name,
        logs
      );
    }

    if (settings.email) {
      await tryFillField(
        page,
        [
          'input[type="email"]',
          'input[name*="email" i]',
          'input[placeholder*="email" i]',
          'input[id*="email" i]',
          'input[aria-label*="email" i]',
          "#email",
        ],
        settings.email,
        logs
      );
    }

    if (settings.phone) {
      await tryFillField(
        page,
        [
          'input[type="tel"]',
          'input[name*="phone" i]',
          'input[placeholder*="phone" i]',
          "#phone",
        ],
        settings.phone,
        logs
      );
    }

    if (settings.linkedinUrl) {
      await tryFillField(
        page,
        [
          'input[name*="linkedin" i]',
          'input[placeholder*="linkedin" i]',
          'input[id*="linkedin" i]',
        ],
        settings.linkedinUrl,
        logs
      );
    }

    if (settings.githubUrl) {
      await tryFillField(
        page,
        [
          'input[name*="github" i]',
          'input[placeholder*="github" i]',
          'input[id*="github" i]',
        ],
        settings.githubUrl,
        logs
      );
    }

    if (settings.portfolioUrl) {
      await tryFillField(
        page,
        [
          'input[name*="website" i]',
          'input[name*="portfolio" i]',
          'input[placeholder*="website" i]',
          'input[placeholder*="portfolio" i]',
        ],
        settings.portfolioUrl,
        logs
      );
    }

    if (settings.coverLetterTemplate) {
      await tryFillField(
        page,
        [
          'textarea[name*="cover" i]',
          'textarea[placeholder*="cover" i]',
          'textarea[name*="message" i]',
          'textarea[placeholder*="message" i]',
          'textarea[name*="why" i]',
        ],
        settings.coverLetterTemplate,
        logs
      );
    }

    if (resumeBuffer) {
      try {
        const fileInput = await page.$('input[type="file"]');
        if (fileInput) {
          const fs = await import("fs");
          const os = await import("os");
          const tempDir = os.tmpdir();
          const separator = tempDir.includes("\\") ? "\\" : "/";
          const tempPath = `${tempDir}${separator}autopply-resume-${Date.now()}.pdf`;
          fs.writeFileSync(tempPath, resumeBuffer);
          await fileInput.uploadFile(tempPath);
          logs.push("Uploaded resume file");
          try {
            fs.unlinkSync(tempPath);
          } catch {
            /* ignore */
          }
        }
      } catch (error) {
        logs.push(`Could not upload resume: ${error}`);
      }
    }

    const submitSelectors = [
      'button[type="submit"]',
      'input[type="submit"]',
      ".submit-btn",
      "#submit",
    ];

    let submitted = false;
    for (const selector of submitSelectors) {
      try {
        const button = await page.$(selector);
        if (button) {
          await button.click();
          logs.push(`Clicked submit: ${selector}`);
          submitted = true;
          await new Promise((resolve) => setTimeout(resolve, 2500));
          break;
        }
      } catch {
        continue;
      }
    }

    if (!submitted) {
      submitted = await clickByText(
        page,
        ["button", "input[type='submit']"],
        ["Submit Application", "Submit", "Send Application", "Apply"],
        logs
      );
      if (submitted) {
        await new Promise((resolve) => setTimeout(resolve, 2500));
      }
    }

    if (submitted) {
      if (await hasSubmissionConfirmation(page)) {
        logs.push("Submission confirmation detected");
        return {
          success: true,
          status: "submitted",
          message: "Application submission was confirmed by the job site.",
          logs,
          finalUrl: page.url(),
        };
      }

      logs.push("Submit was clicked, but no confirmation message was detected");
      return {
        success: true,
        status: "submitted_unconfirmed",
        message:
          "Submit was clicked, but the job site did not show a confirmation message. Treat this as pending until you receive email or see confirmation on the site.",
        logs,
        finalUrl: page.url(),
      };
    }

    logs.push("Form filled but submit button was not found");
    return {
      success: true,
      status: "prefilled",
      message: "Form was pre-filled but submit button not found.",
      logs,
      finalUrl: page.url(),
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    logs.push(`Error: ${errorMsg}`);
    return {
      success: false,
      status: "error",
      message: `Auto-apply failed: ${errorMsg}`,
      logs,
    };
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}
