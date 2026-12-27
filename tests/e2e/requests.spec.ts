import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import demo from "../../docs/demo/url-shortener.architekt.json";
import { seedWorkspace } from "./saved-workspace";

const key = "architekt:architecture-editor";
const saved = (page: Page) => page.evaluate(k => localStorage.getItem(k), key);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const press = (page: Page, name: string) => button(page, name).press("Enter");
const choose = (page: Page) => page.getByRole("button", { name: /Resolve a short URL/ }).press("Enter");
const current = (page: Page) => page.locator(".react-flow__edge.path-current");
const summary = (page: Page) => page.locator(".step-summary");
const step = (page: Page, position: number) => page.locator(".step-list button").nth(position - 1);

async function practice(page: Page) {
  await page.goto("/");
  await press(page, "Explore an example");
  await press(page, "Explore requests");
  await choose(page);
}

async function temporary(page: Page) {
  await press(page, "Structure");
  await press(page, "Inspect API to Database");
  await press(page, "Start temporary path");
  await expect(current(page)).toHaveAttribute("data-id", "api-to-database");
}

test("the guide opens a keyboard walkthrough, including both alternatives, a response and background work", async ({ page }) => {
  await page.goto("/");
  await press(page, "Explore an example");
  await press(page, "Queue the click for later");
  await press(page, "Explore requests");
  await expect(page.getByText(/No requests run/)).toBeVisible();
  await choose(page);
  await expect(page.getByRole("heading", { name: "Resolve a short URL" })).toBeFocused();
  for (const hit of [true, false]) {
    if (!hit) await press(page, "Cache miss");
    const expected = ["browser-gateway", "gateway-links", "links-cache", ...(hit ? [] : ["links-urls"]),
      "links-clicks", null, "clicks-worker", "worker-reports"];
    await expect(page.locator(".step-list li")).toHaveCount(expected.length);
    for (const [i, id] of expected.entries()) {
      if (i) await press(page, "Next step");
      await expect(step(page, i + 1)).toHaveAttribute("aria-current", "step");
      await expect(summary(page)).toContainText(`Step ${i + 1} of ${expected.length}`);
      if (!id) {
        await expect(current(page)).toHaveCount(0);
        await expect(page.locator(".react-flow__node.path-current")).toHaveCount(1);
        await expect(summary(page)).toContainText("Return the redirect");
        continue;
      }
      const link = demo.graph.connections.find(c => c.id === id)!;
      const endpoints = [link.sourceComponentId, link.targetComponentId];
      await expect(current(page)).toHaveAttribute("data-id", id);
      await expect(current(page).locator(".react-flow__edge-path")).toHaveAttribute("marker-end", /url/);
      await expect(page.locator(".react-flow__node.path-current")).toHaveCount(2);
      for (const endpoint of endpoints) {
        await expect(page.locator(`.react-flow__node[data-id="${endpoint}"]`)).toHaveClass(/path-current/);
      }
      await expect(summary(page).locator(".step-endpoints button")).toHaveText(
        endpoints.map(endpoint => demo.graph.components.find(c => c.id === endpoint)!.name));
      if (id === "links-cache" && hit) {
        await expect(summary(page)).toContainText("skip the URL database");
        await expect(page.locator('.react-flow__edge[data-id="links-urls"]')).toHaveClass(/path-other/);
      }
      if (id === "clicks-worker") {
        await expect(summary(page)).toContainText("Background work");
        await expect(current(page).locator(".react-flow__edge-path")).not.toHaveCSS("stroke-dasharray", "none");
      }
    }
    await expect(button(page, "Next step")).toBeDisabled();
    await expect(button(page, "Next step")).toBeFocused();
  }
  await press(page, "Previous step");
  await press(page, "Inspect Async messaging");
  await expect(page.locator(".inspector")).toContainText("Source · Click Events");
  await expect(page.locator(".inspector")).toContainText("Destination · Analytics Worker");
  await press(page, "Back to request");
  await expect(current(page)).toHaveAttribute("data-id", "clicks-worker");
  await press(page, "Inspect Analytics Worker");
  await expect(page.locator(".inspector")).toContainText("Inspect group · Click analytics");
  await press(page, "Back to request");
  await press(page, "Reset");
  await expect(button(page, "Cache hit")).toHaveAttribute("aria-pressed", "true");
  await expect(current(page)).toHaveAttribute("data-id", "browser-gateway");
  await page.keyboard.press("Escape");
  await expect(button(page, "Requests")).toBeFocused();
  await expect(current(page)).toHaveCount(0);
  await press(page, "Guide");
  await expect(button(page, "Queue the click for later")).toHaveAttribute("aria-pressed", "true");
  await expect(button(page, "Undo")).toBeDisabled();
  expect(await saved(page)).toBeNull();
});

test("only a stale branch is unavailable, Undo and Redo restore validity without restoring exploration", async ({ page }) => {
  await practice(page);
  await press(page, "Cache miss");
  await step(page, 4).click();
  await press(page, "Inspect Data access");
  await page.getByLabel("Change connection type from Link Service to URL Database").selectOption("streaming");
  await press(page, "Back to request");
  await expect(page.locator(".request-problem")).toContainText("connection type changed");
  await expect(current(page)).toHaveCount(0);
  await press(page, "Cache hit");
  await expect(current(page)).toHaveCount(1);
  await press(page, "Cache miss");
  await press(page, "Undo");
  await step(page, 4).click();
  await expect(current(page)).toHaveAttribute("data-id", "links-urls");
  await press(page, "Redo");
  await expect(page.locator(".request-problem")).toContainText("Path unavailable");
  await press(page, "Undo");
  await press(page, "Inspect Data access");
  await press(page, "Delete connection from Link Service to URL Database");
  await expect(page.locator(".request-problem")).toContainText("removed");
  await press(page, "Undo");
  await expect(current(page)).toHaveAttribute("data-id", "links-urls");
  await press(page, "Exit exploration");
  await expect(button(page, "Requests")).toBeFocused();
  await press(page, "Requests");
  await expect(page.getByRole("heading", { name: "Follow a request" })).toBeVisible();
});

test("practice leaves workspace history, exports, storage and disabled AI intact", async ({ page }) => {
  await seedWorkspace(page);
  await page.route("**/api/ai-access/status", route => route.fulfill({ json: { status: "temporarily-unavailable" } }));
  const calls: string[] = [];
  await page.route("**/api/architecture/**", route => { calls.push(route.request().url()); return route.abort(); });
  await page.goto("/");
  const original = await saved(page);
  await press(page, "Examples");
  await press(page, "Open practice copy");
  await press(page, "Requests");
  await choose(page);
  await step(page, 6).click();
  await press(page, "Open Design Brief: URL shortener");
  for (const format of ["JSON", "Markdown", "PNG"]) {
    const download = page.waitForEvent("download");
    await press(page, "Export " + format);
    const data = await readFile(await (await download).path());
    if (format === "JSON") expect(JSON.parse(data.toString())).toEqual(demo);
    if (format === "Markdown") expect(data.toString()).not.toContain("Resolve a short URL");
    if (format === "PNG") expect(data.subarray(1, 4).toString()).toBe("PNG");
  }
  await press(page, "Return to workspace");
  await expect(button(page, "Requests")).toHaveCount(0);
  await expect(button(page, "Undo")).toBeDisabled();
  expect(await saved(page)).toBe(original);
  await press(page, "Generate architecture");
  await expect(button(page, "Generate")).toBeDisabled();
  expect(calls).toEqual([]);
  await press(page, "Add");
  await press(page, "Add Service component");
  await expect(page.locator(".react-flow__node-architekt")).toHaveCount(3);
  await press(page, "Undo");
  await expect(page.locator(".react-flow__node-architekt")).toHaveCount(2);
});

test("temporary paths never rebind across a same-ID import or its Undo and Redo", async ({ page }) => {
  await seedWorkspace(page);
  await page.goto("/");
  await temporary(page);
  const source = JSON.parse((await saved(page))!);
  source.designContext.title = "Another document";
  await page.getByRole("button", { name: /^Open Design Brief:/ }).click();
  await press(page, "Import JSON");
  await page.getByLabel("Choose Architekt JSON file").setInputFiles({
    name: "same.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(source)),
  });
  await press(page, "Replace document");
  for (const action of ["Undo", "Redo"]) {
    await expect(button(page, "Requests")).toHaveCount(0);
    await temporary(page);
    await press(page, action);
    await expect(current(page)).toHaveCount(0);
    await expect(button(page, "Requests")).toHaveCount(0);
  }
});

test("mocked proposal Apply and a recovery reset discard temporary paths", async ({ page }) => {
  await seedWorkspace(page);
  await page.route("**/api/ai-access/status", route => route.fulfill({ json: { status: "enabled" } }));
  await page.route("**/api/architecture/generate", route => route.fulfill({ json: {
    components: [{ ref: "service", name: "Catalog", kind: "service" }], connections: [],
    summary: "A catalog service.", assumptions: [],
  } }));
  await page.goto("/");
  await temporary(page);
  await press(page, "Generate architecture");
  await page.getByRole("textbox", { name: "Describe your system" }).fill("A catalog");
  await button(page, "Generate").click();
  await press(page, "Apply to diagram");
  await expect(button(page, "Requests")).toHaveCount(0);
  await expect(page.locator(".react-flow__node-architekt")).toHaveCount(1);
  await press(page, "Undo");
  await expect(button(page, "Requests")).toHaveCount(0);
  await page.evaluate(k => localStorage.setItem(k, "{invalid"), key);
  await page.reload();
  await temporary(page);
  page.once("dialog", dialog => dialog.accept());
  await press(page, "Reset saved workspace");
  await expect(button(page, "Requests")).toHaveCount(0);
  await expect(page.locator(".react-flow__node-architekt")).toHaveCount(0);
});

test("long duplicate names preserve reciprocal direction, rename and path identity", async ({ page }) => {
  const name = "OrderProcessing".repeat(5);
  const doc = structuredClone(demo);
  doc.graph.components[0].name = doc.graph.components[1].name = name;
  doc.graph.connections.push({ id: "back", sourceComponentId: "gateway", targetComponentId: "browser", kind: "request-response" });
  doc.nodePositions[0].x = -180;
  await page.addInitScript(value => localStorage.setItem("architekt:architecture-editor", JSON.stringify(value)), doc);
  await page.goto("/");
  await press(page, "Structure");
  await press(page, `Inspect ${name} (browser) to ${name} (gateway)`);
  await press(page, "Start temporary path");
  await expect(current(page)).toHaveAttribute("data-id", "browser-gateway");
  await page.locator(".path-extend select").selectOption("back");
  await expect(current(page)).toHaveAttribute("data-id", "back");
  await expect(summary(page).locator(".step-endpoints button")).toHaveText([`${name} (gateway)`, `${name} (browser)`]);
  await expect(page.locator(".react-flow__edge.path-past")).toHaveAttribute("data-id", "browser-gateway");
  await expect(button(page, "Undo")).toBeDisabled();
  await press(page, `Inspect ${name} (browser)`);
  await press(page, `Rename ${name} (browser)`);
  await page.getByRole("textbox", { name: /^Rename/ }).fill("Web client");
  await press(page, "Save");
  await press(page, "Back to request");
  await expect(summary(page)).toContainText("Web client");
  await expect(current(page)).toHaveAttribute("data-id", "back");
  await press(page, "Undo");
  await expect(summary(page)).toContainText("(browser)");
  await press(page, "Previous step");
  await expect(button(page, "Redo")).toBeEnabled();
  await press(page, "Redo");
  await expect(summary(page)).toContainText("Web client");
  expect(await page.locator(".workbench-dock-content").evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test.describe("request sheet", () => {
  test.use({ hasTouch: true, reducedMotion: "reduce" });
  for (const colorScheme of ["dark", "light"] as const) {
    test(`touch targets and steps stay visible in ${colorScheme} with reduced motion`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.emulateMedia({ colorScheme });
      await practice(page);
      await button(page, "Cache miss").tap();
      for (const i of [4, 5, 7]) {
        await step(page, i).tap();
        await expect(step(page, i)).toHaveAttribute("aria-current", "step");
        await expect(current(page).locator(".react-flow__edge-path")).toHaveCSS("animation-name", "none");
        await expect.poll(() => page.evaluate(() => {
          const pane = document.querySelector(".workbench-canvas")!.getBoundingClientRect();
          const endpoints = [...document.querySelectorAll(".react-flow__node.path-current")];
          return endpoints.every(element => {
            const box = element.getBoundingClientRect();
            return box.left >= pane.left && box.right <= pane.right && box.top >= pane.top && box.bottom <= pane.bottom;
          }) && endpoints.length === 2;
        })).toBe(true);
        await expect(summary(page)).toBeInViewport();
      }
      await button(page, "Focus step").tap();
      await button(page, "Fit view").tap();
      await expect(page.locator(".react-flow__node-architekt")).toHaveCount(8);
      await page.setViewportSize({ width: 320, height: 568 });
      await page.evaluate(() => { document.documentElement.style.fontSize = "24px"; });
      await button(page, "Previous step").tap();
      expect(await page.locator(".workbench-dock-content").evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
      await button(page, "Exit exploration").tap();
      await expect(button(page, "Requests")).toBeFocused();
    });
  }
});
