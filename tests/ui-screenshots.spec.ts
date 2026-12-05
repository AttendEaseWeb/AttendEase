import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs";

const viewports = [
  { name: "360", width: 360, height: 800 },
  { name: "768", width: 768, height: 1024 },
  { name: "1280", width: 1280, height: 800 },
] as const;
const themes = ["light", "dark"] as const;

const screens = [
  { name: "auth", auth: null },
  { name: "dashboard", auth: { role: "ADMIN" } },
  { name: "classes", auth: { role: "ADMIN" } },
  { name: "attendance", auth: { role: "ADMIN" } },
  { name: "users", auth: { role: "ADMIN" } },
  { name: "take-attendance", auth: { role: "ADMIN" } },
] as const;

// Minimal class + roster fixture so the Take Attendance modal can open on CI.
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
const demoStudents = [
  { id: "demo-student-1", name: "Ana Cruz", email: "ana@example.edu", role: "STUDENT", gender: "FEMALE", studentId: "ST-2026-0001", createdAt: new Date(0).toISOString() },
  { id: "demo-student-2", name: "Ben Reyes", email: "ben@example.edu", role: "STUDENT", gender: "MALE", studentId: "ST-2026-0002", createdAt: new Date(0).toISOString() },
];

async function seedClassData(page: Page) {
  await page.route("**/api/classes", (route) => route.fulfill({ json: [demoClass] }));
  await page.route("**/api/sessions", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/excuses/class/*", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/users", (route) => route.fulfill({ json: demoStudents }));
}

async function seedAuth(page: Page, role: string) {
  await page.addInitScript((r) => {
    localStorage.setItem("attendease_user", JSON.stringify({ id: "demo", name: "Demo User", email: "demo@attendease.edu", role: r, createdAt: new Date().toISOString() }));
    localStorage.setItem("attendease_token", "demo-token");
  }, role);
}

test.beforeAll(() => { fs.mkdirSync("test-results/screenshots", { recursive: true }); });

for (const theme of themes) {
  for (const vp of viewports) {
    for (const screen of screens) {
      test(`${screen.name} ${theme} ${vp.name}`, async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.addInitScript((t) => localStorage.setItem("attendease-theme", t), theme);
        if (screen.auth) await seedAuth(page, screen.auth.role);
        if (screen.name === "take-attendance") await seedClassData(page);

        await page.goto("/");
        await page.waitForTimeout(1000);

        // navigate by tab label where applicable
        const tabMap: Record<string, string> = { classes: "Classes", attendance: "Attendance", users: "Directory", "take-attendance": "Classes" };
        const tab = tabMap[screen.name];
        if (tab) {
          const btn = page.getByRole("button", { name: new RegExp(tab, "i") }).first();
          if (await btn.isVisible().catch(() => false)) { await btn.click(); await page.waitForTimeout(600); }
        }
        if (screen.name === "take-attendance") {
          const expand = page.getByRole("button", { name: /expand all/i }).first();
          if (await expand.isVisible().catch(() => false)) { await expand.click(); await page.waitForTimeout(600); }
          const take = page.getByRole("button", { name: /launch attendance|take attendance/i }).first();
          if (await take.isVisible().catch(() => false)) { await take.click(); await page.waitForTimeout(800); }
        }

        // Prove the intended screen is on-screen rather than silently falling back.
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        if (screen.name === "take-attendance") {
          await expect(page.getByRole("dialog")).toBeVisible();
        }

        // Content must scroll vertically without horizontal clipping.
        const overflow = await page.evaluate(() => {
          const el = document.getElementById("main-scroll-container");
          if (!el) return null;
          return {
            x: el.scrollWidth - el.clientWidth,
            overflowY: getComputedStyle(el).overflowY,
          };
        });
        if (overflow) {
          expect(overflow.x).toBeLessThanOrEqual(1);
          expect(overflow.overflowY).toBe("auto");
        }

        // Reveal below-the-fold content so entrance animations finish before capture/axe.
        await page.evaluate(async () => {
          const sc = document.getElementById("main-scroll-container");
          const target = sc ?? document.scrollingElement!;
          target.scrollTop = target.scrollHeight;
          await new Promise((r) => setTimeout(r, 400));
          target.scrollTop = 0;
        });
        await page.waitForTimeout(800);

        await page.screenshot({ path: `test-results/screenshots/${screen.name}-${theme}-${vp.name}.png`, fullPage: true });
        const results = await new AxeBuilder({ page }).analyze();
        const file = `test-results/screenshots/axe-${screen.name}-${theme}-${vp.name}.json`;
        fs.writeFileSync(file, JSON.stringify(results.violations, null, 2));
        // Fail on serious/critical; minor/moderate are recorded for triage.
        const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
        expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
      });
    }
  }
}
