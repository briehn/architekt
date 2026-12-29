import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import demo from "../../docs/demo/url-shortener.architekt.json";
import { seedWorkspace } from "./saved-workspace";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const press = (page: Page, name: string) => button(page, name).press("Enter");
const results = (page: Page) => page.locator(".workload-results");
const edge = (page: Page, id: string) => page.locator(`.react-flow__edge[data-id="${id}"]`);
const mode = (page: Page, value: string) => page.getByLabel("Describe demand").selectOption(value);
const example = (page: Page) => press(page, "Use example · 80% hits");
const key = "architekt:architecture-editor";
const saved = (page: Page) => page.evaluate(k => localStorage.getItem(k), key);

async function start(page: Page) {
  await page.goto("/");
  await press(page, "Explore an example");
  await press(page, "Requests");
  await page.getByRole("button", { name: /Resolve a short URL/ }).press("Enter");
  await press(page, "Workload");
  await expect(page.getByRole("heading", { name: "Workload" })).toBeFocused();
}
async function custom(page: Page, endpoints = "API to Database") {
  await press(page, "Structure");
  await press(page, "Inspect " + endpoints);
  await press(page, "Start temporary path");
}
async function confirmSequence(page: Page) {
  await press(page, "Workload");
  await mode(page, "direct");
  await page.getByLabel("Operations per second").fill("45");
  await expect(results(page)).toHaveCount(0);
  await page.getByLabel(/Assume one traversal/).check();
}

test("explicit example, daily averages, peak, clearing, invalid values and zero stay distinct", async ({ page }) => {
  await start(page);
  await expect(page.locator(".workload-problem")).toContainText("Traffic unknown");
  await expect(page.locator(".wire-rate")).toHaveCount(0);
  await example(page);
  await expect(results(page)).toContainText("2,000 per day");
  await expect(results(page)).toContainText("0.0231481/s");
  await mode(page, "daily");
  await page.getByLabel("Daily active users", { exact: true }).fill("200");
  await expect(results(page)).toContainText("2,000 per day");
  await mode(page, "concurrent");
  await example(page);
  await expect(results(page)).toContainText("1,000 users ÷ 5 s = 200/s");
  await page.getByLabel("Model a peak").check();
  await expect(results(page)).toHaveCount(0);
  await page.getByLabel(/Peak multiplier/).fill("2.5");
  await expect(results(page)).toContainText("500/s");
  await page.getByLabel("Seconds per operation").fill("0");
  await expect(page.locator(".workload-problem")).toContainText("positive");
  await mode(page, "direct");
  const field = page.getByLabel("Redirects per second");
  for (const invalid of ["-1", "Infinity", "0xff", "1e309", "1e-999"]) {
    await field.fill(invalid);
    await expect(page.locator(".workload-problem")).toContainText("Check inputs");
  }
  await field.fill("0");
  await expect(results(page)).toContainText("0 reads/s");
  await expect(edge(page, "links-urls")).toHaveClass(/rate-zero/);
  await field.clear();
  await expect(page.locator(".wire-rate")).toHaveCount(0);
  await expect(button(page, "Undo")).toBeDisabled();
  expect(await saved(page)).toBeNull();
});

test("cache mix drives stable labels and synchronized inspection independently of cursor and navigation", async ({ page }) => {
  await start(page);
  await mode(page, "direct");
  await example(page);
  const reads = edge(page, "links-urls");
  await expect(reads.locator(".wire-rate")).toHaveText("20/s");
  const paths = () => page.locator(".react-flow__edge-path").evaluateAll(nodes => nodes.map(n => n.getAttribute("d")));
  const before = await paths();
  await press(page, "Try 95% hits");
  await expect(reads.locator(".wire-rate")).toHaveText("5/s");
  await expect(edge(page, "links-clicks").locator(".wire-rate")).toHaveText("100/s");
  await expect(edge(page, "clicks-worker")).toHaveClass(/rate-unknown/);
  await expect(results(page)).toContainText("15 fewer reads/s (75% lower)");
  expect(await paths()).toEqual(before);
  await page.getByText("How traffic is calculated").click();
  await expect(page.locator(".workload-view")).toContainText("100/s × (5% × 1) = 5 reads/s");
  await reads.press("Enter");
  await expect(page.locator(".workload-inspection")).toContainText("0.05 per operation");
  await press(page, "Back to workload");
  await page.locator('.react-flow__node[data-id="links"]').press("Enter");
  await expect(page.locator(".workload-inspection")).toContainText("Out · reads5/s");
  await press(page, "Back to workload");
  await press(page, "Close utility panel");
  await expect(page.locator(".wire-rate")).toHaveCount(0);
  await reads.press("Enter");
  await expect(page.locator(".wire-rate")).toHaveCount(0);
  await press(page, "Back to workload");
  await expect(reads.locator(".wire-rate")).toHaveText("5/s");
  await press(page, "Back to request");
  await press(page, "Cache miss");
  await expect(page.locator(".wire-rate")).toHaveCount(0);
  await press(page, "Workload");
  await expect(reads.locator(".wire-rate")).toHaveText("5/s");
  await page.getByLabel("Show traffic").uncheck();
  await expect(page.locator(".wire-rate")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(button(page, "Requests")).toBeFocused();
  await press(page, "Requests");
  await expect(results(page)).toContainText("5 reads/s");
  await press(page, "Reset");
  await expect(results(page)).toHaveCount(0);
  await press(page, "Exit exploration");
  await press(page, "Requests");
  await expect(page.getByRole("heading", { name: "Follow a request" })).toBeVisible();
});

test("payloads are per link, optional and direction-specific with independent bandwidth assumptions", async ({ page }) => {
  await start(page);
  await mode(page, "concurrent");
  await example(page);
  await page.getByText("Payloads & bandwidth").click();
  const payload = page.locator(".workload-payload");
  await expect(payload).toContainText("Unknown size");
  await press(page, "Try 512 B out, 2,048 B back");
  await expect(payload).toContainText("102,400 B/s");
  await expect(payload).toContainText("409,600 B/s");
  await page.getByLabel("Response size unit").selectOption("KiB");
  await page.getByLabel("Response size", { exact: true }).fill("2");
  await expect(payload).toContainText("409,600 B/s");
  await page.getByLabel("Show forward B/s on canvas").check();
  await expect(edge(page, "browser-gateway").locator(".wire-rate")).toHaveText("102400 B/s");
  await expect(edge(page, "gateway-links")).toHaveClass(/rate-unknown/);
  await expect(edge(page, "browser-gateway")).toHaveAccessibleName(/102,400/);
  await payload.locator("select").first().selectOption("links-clicks");
  await expect(page.getByLabel("Response size")).toHaveCount(0);
  await page.getByLabel("Event size", { exact: true }).fill("50");
  await expect(payload).toContainText("10,000 B/s");
  await edge(page, "browser-gateway").press("Enter");
  await expect(page.locator(".workload-inspection")).toContainText("409,600 B/s");
});

test("invalid referenced branch clears results even at 100% hits, Undo and Redo revalidate", async ({ page }) => {
  await start(page);
  await example(page);
  await page.getByLabel("Cache hits (%)").fill("100");
  await edge(page, "links-urls").press("Enter");
  await page.getByLabel("Change connection type from Link Service to URL Database").selectOption("streaming");
  await expect(page.locator(".workload-problem")).toContainText("connection type changed");
  await expect(page.locator(".wire-rate")).toHaveCount(0);
  await press(page, "Undo");
  await expect(results(page)).toContainText("0 reads/s");
  await press(page, "Redo");
  await expect(page.locator(".workload-problem")).toContainText("Operation unavailable");
  await press(page, "Undo");
  await edge(page, "links-urls").press("Enter");
  await press(page, "Delete connection from Link Service to URL Database");
  await expect(page.locator(".workload-problem")).toContainText("removed");
  await press(page, "Undo");
  await expect(results(page)).toContainText("0 reads/s");
});

test("temporary paths require consent, reset on extension and stop at asynchronous offers", async ({ page }) => {
  await page.addInitScript(doc => localStorage.setItem("architekt:architecture-editor", JSON.stringify(doc)), demo);
  await page.goto("/");
  await custom(page, "API Gateway to Link Service");
  await confirmSequence(page);
  await expect(results(page)).toContainText("45/s");
  await page.getByText("Payloads & bandwidth").click();
  await press(page, "Try 512 B out, 2,048 B back");
  await expect(page.locator(".workload-payload")).toContainText("23,040 B/s");
  await press(page, "Back to request");
  await page.locator(".path-extend select").selectOption("links-clicks");
  await confirmSequence(page);
  await expect(edge(page, "links-clicks").locator(".wire-rate")).toHaveText("45/s");
  await expect(edge(page, "links-cache")).toHaveClass(/rate-other/);
  await press(page, "Back to request");
  await page.locator(".path-extend select").selectOption("clicks-worker");
  await confirmSequence(page);
  await expect(page.locator(".workload-problem")).toContainText("Unsupported workload");
  await expect(page.locator(".wire-rate")).toHaveCount(0);
  await page.reload();
  await expect(button(page, "Requests")).toHaveCount(0);
});

test("isolates practice and ordinary editing, exports stay canonical with a paused workload", async ({ page }) => {
  await seedWorkspace(page);
  const calls: string[] = [];
  await page.route("**/api/architecture/**", route => { calls.push(route.request().url()); return route.abort(); });
  await page.goto("/");
  const original = await saved(page);
  await custom(page);
  await confirmSequence(page);
  await page.getByText("Inspect traffic").click();
  await expect(page.locator(".workload-row").first()).toContainText("45 accesses/s");
  await page.getByRole("button", { name: /^Open Design Brief:/ }).click();
  await expect(page.locator(".wire-rate")).toHaveCount(0);
  for (const format of ["JSON", "Markdown", "PNG"]) {
    const download = page.waitForEvent("download");
    await press(page, "Export " + format);
    const bytes = await readFile(await (await download).path());
    if (format === "JSON") expect(JSON.parse(bytes.toString())).toEqual(JSON.parse(original!));
    if (format === "Markdown") expect(bytes.toString()).not.toMatch(/Workload|45 accesses/);
    if (format === "PNG") expect(bytes.subarray(1, 4).toString()).toBe("PNG");
  }
  await press(page, "Requests");
  await expect(results(page)).toContainText("45/s");
  await press(page, "Examples");
  await press(page, "Open practice copy");
  await press(page, "Requests");
  await expect(page.getByRole("heading", { name: "Follow a request" })).toBeVisible();
  await press(page, "Return to workspace");
  await expect(button(page, "Requests")).toHaveCount(0);
  await expect(button(page, "Undo")).toBeDisabled();
  await press(page, "Generate architecture");
  await expect(button(page, "Generate")).toBeDisabled();
  expect(calls).toEqual([]);
  expect(await saved(page)).toBe(original);
});

test("same-ID replacement, history crossings, mocked Apply and recovery reset discard the workload", async ({ page }) => {
  await seedWorkspace(page);
  await page.route("**/api/ai-access/status", route => route.fulfill({ json: { status: "enabled" } }));
  await page.route("**/api/architecture/generate", route => route.fulfill({ json: {
    components: [{ ref: "service", name: "Catalog", kind: "service" }], connections: [],
    summary: "A catalog.", assumptions: [],
  } }));
  await page.goto("/");
  const source = JSON.parse((await saved(page))!);
  const openFresh = async () => {
    await expect(button(page, "Requests")).toHaveCount(0);
    await custom(page);
    await confirmSequence(page);
    await expect(results(page)).toContainText("45/s");
  };
  await openFresh();
  source.designContext.title = "New workspace";
  await page.getByRole("button", { name: /^Open Design Brief:/ }).click();
  await press(page, "Import JSON");
  await page.getByLabel("Choose Architekt JSON file").setInputFiles({
    name: "same.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(source)),
  });
  await press(page, "Replace document");
  await openFresh();
  await press(page, "Undo");
  await openFresh();
  await press(page, "Redo");
  await openFresh();
  await press(page, "Generate architecture");
  await page.getByRole("textbox", { name: "Describe your system" }).fill("A catalog");
  await button(page, "Generate").click();
  await press(page, "Apply to diagram");
  await expect(button(page, "Requests")).toHaveCount(0);
  await expect(page.locator(".react-flow__node-architekt")).toHaveCount(1);
  await press(page, "Undo");
  await expect.poll(async () => JSON.parse((await saved(page))!).graph.components.length).toBe(2);
  // Seed the new page after the outgoing editor has flushed any pending Undo.
  await page.addInitScript(k => localStorage.setItem(k, "{invalid"), key);
  await page.reload();
  await expect(button(page, "Reset saved workspace")).toBeVisible();
  await openFresh();
  page.once("dialog", dialog => dialog.accept());
  await press(page, "Reset saved workspace");
  await expect(button(page, "Requests")).toHaveCount(0);
  await expect(page.locator(".react-flow__node-architekt")).toHaveCount(0);
});

for (const schemaVersion of [1, 2, 3, 4, 5]) {
  test(`V${schemaVersion} opens unchanged and exports only V5 document fields`, async ({ page }) => {
    const doc = {
      schemaVersion, ...(schemaVersion === 5 && { designContext: demo.designContext }),
      graph: {
        components: demo.graph.components.map(({ id, name, kind }) => ({ id, name, ...(schemaVersion > 1 && { kind }) })),
        connections: demo.graph.connections.map(({ id, sourceComponentId, targetComponentId, kind }) =>
          ({ id, sourceComponentId, targetComponentId, ...(schemaVersion > 2 && { kind }) })),
        ...(schemaVersion >= 4 && { boundaries: demo.graph.boundaries }),
      },
      nodePositions: demo.nodePositions,
    };
    await page.addInitScript(value => localStorage.setItem("architekt:architecture-editor", JSON.stringify(value)), doc);
    await page.goto("/");
    if (schemaVersion > 2) {
      await custom(page, "Browser to API Gateway");
      await confirmSequence(page);
      await expect(results(page)).toContainText("45/s");
    } else {
      await press(page, "Structure");
      await press(page, "Inspect Browser to API Gateway");
      await expect(page.locator(".inspector")).toContainText("Temporary paths support");
      await expect(button(page, "Start temporary path")).toHaveCount(0);
    }
    await page.getByRole("button", { name: /^Open Design Brief:/ }).click();
    const download = page.waitForEvent("download");
    await press(page, "Export JSON");
    const exported = JSON.parse(await readFile(await (await download).path(), "utf8"));
    expect(Object.keys(exported).sort()).toEqual(["designContext", "graph", "nodePositions", "schemaVersion"]);
    expect(exported.schemaVersion).toBe(5);
    expect(exported.graph.connections).toHaveLength(7);
    expect(JSON.parse((await saved(page))!)).toEqual(doc);
  });
}

for (const [width, height] of [[320, 568], [390, 844], [820, 1024], [1440, 960]]) {
  test(`workload layout at ${width}px with reduced motion and enlarged text`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: width === 390 || width === 1440 ? "dark" : "light", reducedMotion: "reduce" });
    await start(page);
    await page.evaluate(() => { document.documentElement.style.fontSize = "24px"; });
    await example(page);
    await page.getByText("Inspect traffic").click();
    await page.getByText("Payloads & bandwidth").click();
    await expect(page.locator(".workload-row").first()).toContainText("requests/s");
    await expect(edge(page, "links-cache").locator(".react-flow__edge-path")).toHaveCSS("animation-name", "none");
    expect(await page.locator(".workbench-dock-content").evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.getByLabel("Cache hits (%)").focus();
    await page.keyboard.press("Tab");
    await expect(button(page, "Try 95% hits")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(results(page)).toContainText("75% lower");
    await results(page).scrollIntoViewIfNeeded();
    await expect(results(page)).toBeInViewport();
  });
}
