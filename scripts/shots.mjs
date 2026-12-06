// Local + CI screenshot/a11y capture. Build with VITE_ENABLE_DEMO_LOGINS=true and
// serve with `vite preview`; this script stubs the API so screens render with data.
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL || "http://localhost:4173";
const ROLE = (process.env.ROLE || "public").trim().toLowerCase();
const OUT = process.env.OUT_DIR || "screenshots";
const SIZES = (process.env.SIZES || "360x780,768x1024,1280x800")
  .split(",")
  .map((s) => s.split("x").map(Number))
  .filter((p) => p.length === 2 && p.every(Number.isFinite));
const THEMES = (process.env.THEMES || "light,dark").split(",");

const puppeteerCore = await import("puppeteer-core");
const puppeteerFull = await import("puppeteer").catch(() => null);
const puppeteer = puppeteerFull?.default ?? puppeteerCore.default;
const axeModule = await import("@axe-core/puppeteer");
const AxePuppeteer = axeModule.AxePuppeteer ?? axeModule.default;

const candidates = [
  process.env.CHROME_PATH,
  "/data/data/com.termux/files/usr/bin/chromium-browser",
  "/usr/bin/chromium-browser",
  "/usr/bin/chromium",
  "/usr/bin/google-chrome",
].filter(Boolean);
const executablePath = candidates.find((p) => fs.existsSync(p)) || (puppeteerFull ? puppeteerFull.default.executablePath() : undefined);

fs.mkdirSync(OUT, { recursive: true });

const demoStudents = [
  { id: "demo-student-1", name: "Ana Cruz", email: "ana@example.edu", role: "STUDENT", gender: "FEMALE", studentId: "ST-2026-0001", createdAt: new Date(0).toISOString() },
  { id: "demo-student-2", name: "Ben Reyes", email: "ben@example.edu", role: "STUDENT", gender: "MALE", studentId: "ST-2026-0002", createdAt: new Date(0).toISOString() },
  { id: "demo-instructor", name: "Demo Instructor", email: "instructor.test@attendease.edu", role: "INSTRUCTOR", createdAt: new Date(0).toISOString() },
  { id: "demo-admin", name: "Demo Admin", email: "admin.test@attendease.edu", role: "ADMIN", createdAt: new Date(0).toISOString() },
];
const demoClass = {
  id: "demo-class-1",
  sectionName: "7-A St. Jude",
  gradeLevel: 7,
  category: "JUNIOR_HIGH",
  subjects: ["Mathematics", "Science"],
  instructorId: "demo-instructor",
  instructorName: "Demo Instructor",
  description: "Demo section for screenshot capture.",
  enrolledStudentIds: ["demo-student-1", "demo-student-2"],
  totalStudents: 2,
  createdAt: new Date(0).toISOString(),
};
const now = new Date("2026-12-06T08:15:00").toISOString();
const demoRecords = [
  { id: "rec-1", sessionId: "sess-1", classId: demoClass.id, classCode: "MATH-7A", sectionName: demoClass.sectionName, subject: "Mathematics", gradeLevel: 7, category: "JUNIOR_HIGH", studentId: "demo-student-1", studentName: "Ana Cruz", studentEmail: "ana@example.edu", checkInTime: now, status: "PRESENT", method: "MANUAL_ENTRY" },
  { id: "rec-2", sessionId: "sess-1", classId: demoClass.id, classCode: "MATH-7A", sectionName: demoClass.sectionName, subject: "Mathematics", gradeLevel: 7, category: "JUNIOR_HIGH", studentId: "demo-student-2", studentName: "Ben Reyes", studentEmail: "ben@example.edu", checkInTime: now, status: "LATE", method: "GEO_CHECKIN" },
  { id: "rec-3", sessionId: "sess-1", classId: demoClass.id, classCode: "MATH-7A", sectionName: demoClass.sectionName, subject: "Mathematics", gradeLevel: 7, category: "JUNIOR_HIGH", studentId: "demo-student-3", studentName: "Cara Lim", studentEmail: "cara@example.edu", checkInTime: now, status: "ABSENT", method: "MANUAL_ENTRY" },
  { id: "rec-4", sessionId: "sess-1", classId: demoClass.id, classCode: "MATH-7A", sectionName: demoClass.sectionName, subject: "Mathematics", gradeLevel: 7, category: "JUNIOR_HIGH", studentId: "demo-student-4", studentName: "Dan Ong", studentEmail: "dan@example.edu", checkInTime: now, status: "EXCUSED", method: "MANUAL_ENTRY" },
];
const demoSessions = [
  { id: "sess-1", title: "Mathematics — 7-A", classId: demoClass.id, sectionName: demoClass.sectionName, subject: "Mathematics", date: "2026-12-06", startTime: "08:00 AM", endTime: "09:30 AM", status: "ACTIVE", room: "Room 201", allowGeofence: false, attendedCount: 2, totalExpectedCount: 2 },
  { id: "sess-2", title: "Science — 7-A", classId: demoClass.id, sectionName: demoClass.sectionName, subject: "Science", date: "2026-12-06", startTime: "10:00 AM", endTime: "11:30 AM", status: "UPCOMING", room: "Lab 2", allowGeofence: false, attendedCount: 0, totalExpectedCount: 2 },
];
const demoExcuse = { id: "exc-1", studentId: "demo-student-3", studentName: "Cara Lim", classId: demoClass.id, className: demoClass.sectionName, instructorId: "demo-instructor", reason: "Fever, with medical certificate attached.", status: "PENDING", createdAt: now, dateOfAbsence: "2026-12-05" };
const demoStats = {
  totalClasses: 1, totalSessions: 12, totalPresent: 42, totalLate: 3, totalAbsent: 2, totalExcused: 1,
  attendanceRate: 92, juniorHighRate: 94, seniorHighRate: 88, recentActivity: demoRecords,
};
const roleUser = (role) =>
  role === "student" ? { ...demoStudents[0], id: "demo-student-1" }
    : role === "instructor" ? { ...demoStudents[2] }
      : { ...demoStudents[3] };

const json = (req, body) => req.respond({ status: 200, contentType: "application/json", body: JSON.stringify(body) });

async function installApiStubs(page, role) {
  await page.setRequestInterception(true);
  page.on("request", (req) => {
    const url = req.url();
    if (!url.startsWith(BASE)) return req.continue();
    const pathname = new URL(url).pathname;
    if (!pathname.startsWith("/api/")) return req.continue();
    if (pathname === "/api/auth/login" || pathname === "/api/auth/register") {
      return json(req, { user: roleUser(role === "public" ? "student" : role), token: "demo-token" });
    }
    if (pathname === "/api/health") return json(req, { ok: true });
    if (pathname === "/api/classes") return json(req, [demoClass]);
    if (pathname === "/api/sessions") return json(req, demoSessions);
    if (pathname === "/api/users") return json(req, demoStudents);
    if (pathname.startsWith("/api/excuses/instructor/")) return json(req, [demoExcuse]);
    if (pathname.startsWith("/api/excuses/class/")) return json(req, []);
    if (pathname === "/api/excuses") return json(req, [demoExcuse]);
    if (pathname === "/api/attendance/stats") return json(req, demoStats);
    if (pathname === "/api/attendance") return json(req, demoRecords);
    if (pathname === "/api/schedule") return json(req, {});
    if (req.method() !== "GET") return json(req, { success: true, id: "demo-created" });
    return json(req, []);
  });
}

async function seed(page, role, theme) {
  await page.evaluateOnNewDocument(
    ({ role, theme, user }) => {
      try {
        localStorage.setItem("attendease-theme", theme);
        if (user) {
          localStorage.setItem("attendease_user", JSON.stringify(user));
          localStorage.setItem("attendease_token", "demo-token");
        } else {
          localStorage.removeItem("attendease_user");
          localStorage.removeItem("attendease_token");
        }
      } catch (e) {}
    },
    { role, theme, user: role === "public" ? null : roleUser(role) },
  );
}

async function clickLabel(page, label) {
  return page.evaluate((label) => {
    const nodes = [...document.querySelectorAll("button,a,[role=button]")];
    const wanted = label.toLowerCase();
    const el = nodes.find((n) => (n.getAttribute("aria-label") || "").trim().toLowerCase() === wanted)
      || nodes.find((n) => (n.textContent || "").trim().toLowerCase().includes(wanted));
    if (el) { el.click(); return true; }
    return false;
  }, label);
}

const tabsFor = (role) =>
  role === "public" ? [] :
    role === "student" ? ["Dashboard", "Attendance"] :
      role === "instructor" ? ["Dashboard", "Classes", "Attendance"] :
        ["Dashboard", "Classes", "Attendance", "Directory"];

const axeRuns = [];
const browser = await puppeteer.launch({
  ...(executablePath ? { executablePath } : {}),
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--jitless"],
});

async function capture(page, name, extra) {
  await page.evaluate(() => {
    const el = document.getElementById("main-scroll-container");
    if (el) el.scrollTo(0, 0);
    window.scrollTo(0, 0);
  });
  await new Promise((r) => setTimeout(r, 350));
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  if (overflow.scrollWidth > overflow.innerWidth + 1) {
    console.warn(`${name}: horizontal overflow ${overflow.scrollWidth} > ${overflow.innerWidth}`);
  }
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  const axe = await new AxePuppeteer(page).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  axeRuns.push({
    name,
    ...extra,
    overflow,
    violations: axe.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes.map((n) => ({ target: n.target, html: (n.html || "").slice(0, 240) })),
    })),
  });
  console.log(`${name}: ${axe.violations.length} violation(s)`);
}

for (const [w, h] of SIZES) {
  for (const theme of THEMES) {
    const page = await browser.newPage();
    // The app registers a service worker; bypass it so API stubs are used.
    await page.setBypassServiceWorker(true);
    await page.setViewport({ width: w, height: h });
    await page.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: theme },
      { name: "prefers-reduced-motion", value: "reduce" },
    ]);
    await installApiStubs(page, ROLE);
    await seed(page, ROLE, theme);
    await page.goto(BASE + "/", { waitUntil: "networkidle2", timeout: 60000 });

    if (ROLE === "public") {
      await page.waitForSelector("h1", { timeout: 20000 });
      await capture(page, `auth-${w}-${theme}`, { role: "public", screen: "auth", width: w, theme });
    } else {
      for (const tab of tabsFor(ROLE)) {
        await page.waitForSelector("h1", { timeout: 20000 });
        if (!(await clickLabel(page, tab))) {
          console.warn(`could not find tab ${tab}`);
          continue;
        }
        await new Promise((r) => setTimeout(r, 700));
        await page.waitForSelector("h1", { timeout: 20000 });
        const screen = tab.toLowerCase();
        await capture(page, `${ROLE}-${screen}-${w}-${theme}`, { role: ROLE, screen, width: w, theme });

        if (screen === "classes") {
          // Expand grade groups so class cards (and their actions) are in the DOM.
          await clickLabel(page, "Expand All");
          await new Promise((r) => setTimeout(r, 500));

          if (await clickLabel(page, "View Section")) {
            try {
              await page.waitForSelector('[role="dialog"]', { timeout: 8000 });
              await new Promise((r) => setTimeout(r, 600));
              await capture(page, `${ROLE}-class-detail-${w}-${theme}`, { role: ROLE, screen: "class-detail", width: w, theme });
              await page.keyboard.press("Escape");
              await new Promise((r) => setTimeout(r, 400));
            } catch (e) {
              console.warn(`class-detail dialog did not open at ${w}/${theme}: ${String(e).slice(0, 120)}`);
            }
          }

          const opened = await clickLabel(page, "Launch Attendance") || await clickLabel(page, "Take Attendance");
          if (opened) {
            try {
              await page.waitForSelector('[role="dialog"]', { timeout: 8000 });
              await new Promise((r) => setTimeout(r, 700));
              await capture(page, `${ROLE}-take-attendance-${w}-${theme}`, { role: ROLE, screen: "take-attendance", width: w, theme });
              await page.keyboard.press("Escape");
              await new Promise((r) => setTimeout(r, 400));
            } catch (e) {
              console.warn(`take-attendance dialog did not open at ${w}/${theme}: ${String(e).slice(0, 120)}`);
            }
          }
        }

        if (screen === "dashboard" && ROLE !== "admin") {
          if (await clickLabel(page, "Configure Schedule")) {
            try {
              await page.waitForSelector('[role="dialog"]', { timeout: 8000 });
              await new Promise((r) => setTimeout(r, 600));
              await capture(page, `${ROLE}-schedule-${w}-${theme}`, { role: ROLE, screen: "schedule", width: w, theme });
              await page.keyboard.press("Escape");
              await new Promise((r) => setTimeout(r, 400));
            } catch (e) {
              console.warn(`schedule dialog did not open at ${w}/${theme}: ${String(e).slice(0, 120)}`);
            }
          }
        }
      }
    }
    await page.close();
  }
}

fs.writeFileSync(path.join(OUT, `axe-${ROLE}.json`), JSON.stringify(axeRuns, null, 2));
// Combined artifact: merge this run's results, replacing any prior entries for this role.
const combinedPath = path.join(OUT, "axe.json");
let combined = [];
try {
  combined = JSON.parse(fs.readFileSync(combinedPath, "utf8")).filter((r) => r.role !== ROLE);
} catch (e) { combined = []; }
fs.writeFileSync(combinedPath, JSON.stringify([...combined, ...axeRuns], null, 2));
await browser.close();
const total = axeRuns.reduce((n, r) => n + r.violations.length, 0);
console.log(`done: ${axeRuns.length} captures, ${total} axe violations, output ${OUT}/`);
process.exitCode = total > 0 ? 1 : 0;
