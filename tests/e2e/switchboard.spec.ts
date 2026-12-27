import { expect, test, type Page } from "@playwright/test";
import demo from "../../docs/demo/url-shortener.architekt.json";
import { seedWorkspace } from "./saved-workspace";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const key = "architekt:architecture-editor";
const saved = (page: Page) => page.evaluate(storageKey => localStorage.getItem(storageKey), key);
const panel = (page: Page) => page.locator(".workbench-dock");
const component = (page: Page, id: string) => page.locator(`.react-flow__node-architekt[data-id="${id}"]`);

test("only missing storage offers entry and Start blank persists even without an edit", async ({ page }) => {
  await page.goto("/");
  await expect(button(page, "Explore an example")).toBeVisible();
  expect(await saved(page)).toBeNull();
  await button(page, "Start blank").press("Enter");
  await expect(button(page, "Choose a component")).toBeVisible();
  const empty = JSON.parse((await saved(page))!);
  expect(empty.graph.components).toEqual([]);
  expect(empty.schemaVersion).toBe(5);
  await page.reload();
  await expect(button(page, "Choose a component")).toBeVisible();
  await expect(button(page, "Start blank")).toHaveCount(0);
  await button(page, "Choose a component").click();
  await button(page, "Add Service component").click();
  await button(page, "Add Cache component").click();
  await expect(page.locator(".react-flow__node-architekt")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(button(page, "Add")).toBeFocused();
});

test("prediction, lesson navigation, reversible edit, Brief and exit stay in memory", async ({ page }) => {
  await page.goto("/");
  await button(page, "Explore an example").click();
  await expect(page.locator(".react-flow__edge")).toHaveCount(7);
  await expect(button(page, "Undo")).toBeDisabled();
  await button(page, "Wait for the report to update").click();
  await expect(panel(page)).toContainText("a slow report could delay");
  for (const [name, id] of [["Redirect Cache", "cache"], ["URL Database", "urls"], ["Click Events", "clicks"]]) {
    await button(page, name).click();
    await expect(component(page, id)).toHaveClass(/selected/);
  }
  await button(page, "Remove reporting link").click();
  await expect(page.locator(".react-flow__edge")).toHaveCount(6);
  await expect(panel(page)).toContainText("Your copy has changed");
  await button(page, "Undo removal").click();
  await expect(page.locator(".react-flow__edge")).toHaveCount(7);
  await button(page, "Read Design Brief").click();
  await expect(panel(page)).toContainText("Decisions");
  await expect(page.locator("textarea").last()).toHaveValue(demo.designContext.decisionsAndTradeoffs);
  const download = page.waitForEvent("download");
  await button(page, "Export JSON").click();
  expect((await download).suggestedFilename()).toMatch(/\.json$/);
  expect(await saved(page)).toBeNull();
  await button(page, "Exit example").click();
  await expect(button(page, "Start blank")).toBeVisible();
  await button(page, "Explore an example").click();
  await button(page, "Explore freely").click();
  await page.reload();
  await expect(button(page, "Start blank")).toBeVisible();
  expect(await saved(page)).toBeNull();
});

test("switching flushes pending workspace edits and restores original Undo and Redo", async ({ page }) => {
  await seedWorkspace(page);
  await page.goto("/");
  await button(page, "Add").click();
  await button(page, "Add Cache component").click();
  await button(page, "Examples").click();
  await button(page, "Open practice copy").click();
  const before = await saved(page);
  expect(JSON.parse(before!).graph.components).toHaveLength(3);
  await expect(button(page, "Undo")).toBeDisabled();
  await button(page, "Queue the click for later").click();
  await button(page, "Remove reporting link").click();
  page.once("dialog", dialog => dialog.dismiss());
  await button(page, "Return to workspace").click();
  await expect(page.locator(".react-flow__edge")).toHaveCount(6);
  page.once("dialog", dialog => dialog.accept());
  await button(page, "Return to workspace").click();
  await expect(page.locator(".react-flow__node-architekt")).toHaveCount(3);
  expect(await saved(page)).toBe(before);
  await button(page, "Undo").click();
  await expect(page.locator(".react-flow__node-architekt")).toHaveCount(2);
  await button(page, "Redo").click();
  await expect(page.locator(".react-flow__node-architekt")).toHaveCount(3);
});

test("a failed pending save prevents entry and corrupt storage remains recoverable", async ({ page }) => {
  await seedWorkspace(page);
  await page.goto("/");
  await button(page, "Add").click();
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error("Full"); }; });
  await button(page, "Add Queue component").click();
  await button(page, "Examples").click();
  await button(page, "Open practice copy").click();
  await expect(page.getByText(/Changes are not saved/)).toBeVisible();
  await expect(page.locator(".react-flow__node-architekt")).toHaveCount(3);
  await page.addInitScript(k => localStorage.setItem(k, "{invalid"), key);
  await page.reload();
  await expect(button(page, "Reset saved workspace")).toBeVisible();
  await button(page, "Examples").click();
  await button(page, "Open practice copy").click();
  await button(page, "Return to workspace").click();
  await expect(button(page, "Reset saved workspace")).toBeVisible();
  expect(await saved(page)).toBe("{invalid");
});

test("keyboard inspection, explicit reverse connection, deletion and history stay directed", async ({ page }) => {
  await seedWorkspace(page);
  await page.goto("/");
  await component(page, "database").press("Enter");
  await expect(panel(page)).toContainText("From API");
  await expect(button(page, "Close utility panel")).toBeFocused();
  await panel(page).getByText("Connect to another component").click();
  await page.getByRole("combobox", { name: "Destination" }).selectOption("api");
  await button(page, "Connect").click();
  await expect(page.locator(".react-flow__edge")).toHaveCount(2);
  await button(page, "To API Generic").click();
  await expect(panel(page)).toContainText("Source · Database");
  await panel(page).getByRole("button", { name: /Reverse link/ }).click();
  await expect(panel(page)).toContainText("Source · API");
  await button(page, "Focus").click();
  await button(page, "Delete connection from API to Database").click();
  await expect(page.locator(".react-flow__edge")).toHaveCount(1);
  await expect(panel(page)).toHaveCount(0);
  await button(page, "Undo").click();
  await expect(page.locator(".react-flow__edge")).toHaveCount(2);
  await page.locator(".react-flow__edge[data-id=api-to-database]").press("Enter");
  await expect(panel(page)).toContainText("Source · API");
  await page.keyboard.press("Escape");
  await expect(button(page, "Structure")).toBeFocused();
  await button(page, "Redo").click();
  await expect(page.locator(".react-flow__edge")).toHaveCount(1);
});

test("Structure resolves duplicates, members, selected edge and long names by stable ID", async ({ page }) => {
  const fixture = structuredClone(demo);
  fixture.graph.components[1].name = "Browser";
  await page.addInitScript(value => localStorage.setItem("architekt:architecture-editor", JSON.stringify(value)), fixture);
  await page.goto("/");
  await button(page, "Structure").click();
  await page.getByRole("searchbox").fill("Browser");
  await button(page, "Inspect Browser (gateway)").click();
  await expect(component(page, "gateway")).toHaveClass(/selected/);
  await expect(panel(page)).toContainText("From Browser (browser)");
  await button(page, "Browse Structure").click();
  await page.getByRole("searchbox").fill("analytics");
  await page.getByRole("button", { name: /Open boundary Click analytics/ }).click();
  await button(page, "Focus group").click();
  await button(page, "Click Events").click();
  await expect(panel(page)).toContainText("Inspect group · Click analytics");
  await button(page, "Inspect group · Click analytics").click();
  await expect(page.locator(".architekt-boundary--selected")).toBeVisible();
  await expect(button(page, "Undo")).toBeDisabled();
});

test.describe("touch workbench", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 }, reducedMotion: "reduce", colorScheme: "dark" });
  test("open a copy, inspect by tapping and return to the guide", async ({ page }) => {
    await page.goto("/");
    await button(page, "Explore an example").tap();
    await button(page, "Explore freely").tap();
    await button(page, "Fit view").tap();
    await component(page, "links").tap();
    await expect(panel(page)).toContainText("Link Service");
    await button(page, "Focus").tap();
    await expect(component(page, "links")).toBeInViewport();
    await button(page, "Why separate click reporting?").tap();
    await expect(panel(page)).toContainText("Should a redirect wait");
  });
});

test("low-zoom edge inspection is accessible and does not persist camera or selection", async ({ page }) => {
  await page.addInitScript(value => localStorage.setItem("architekt:architecture-editor", JSON.stringify(value)), demo);
  await page.goto("/");
  await button(page, "Fit view").click();
  const original = await saved(page);
  for (let i = 0; i < 4; i++) await button(page, "Zoom out").click();
  const edge = page.locator('.react-flow__edge[data-id="links-clicks"]');
  await expect(edge).toHaveAccessibleName("Link Service to Click Events, Async messaging");
  await expect(edge.locator(".wire-caption")).toHaveCSS("opacity", "0");
  // A vertical SVG path has a zero-width layout box. Click the actual
  // stroke in screen coordinates, including the current viewport transform.
  const point = await edge.locator(".react-flow__edge-interaction").evaluate(element => {
    const path = element as SVGPathElement;
    const middle = path.getPointAtLength(path.getTotalLength() / 2).matrixTransform(path.getScreenCTM()!);
    return { x: middle.x, y: middle.y };
  });
  await page.mouse.click(point.x, point.y);
  await expect(panel(page)).toContainText("Destination · Click Events");
  await expect(edge.locator(".wire-caption")).toHaveCSS("opacity", "1");
  await button(page, "Focus").click();
  await expect(component(page, "links")).toBeInViewport();
  await expect(component(page, "clicks")).toBeInViewport();
  await expect(button(page, "Undo")).toBeDisabled();
  expect(await saved(page)).toBe(original);
});

test("a saved Brief without nodes bypasses entry and pending drafts survive declined navigation", async ({ page }) => {
  await page.addInitScript(value => localStorage.setItem("architekt:architecture-editor", JSON.stringify(value)), {
    ...demo, graph: { components: [], connections: [], boundaries: [] }, nodePositions: [],
  });
  await page.goto("/");
  await expect(button(page, "Start blank")).toHaveCount(0);
  await button(page, "Open Design Brief: URL shortener").click();
  const title = page.getByRole("textbox", { name: "Title" });
  await title.fill("Local draft");
  page.once("dialog", dialog => dialog.dismiss());
  await button(page, "Examples").click();
  await expect(title).toHaveValue("Local draft");
  expect(JSON.parse((await saved(page))!).designContext.title).toBe("URL shortener");
});

test("crossing the rail breakpoint keeps a single sheet and preserves a Brief draft", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await seedWorkspace(page);
  await page.goto("/");
  await page.getByRole("button", { name: /Open Design Brief/ }).click();
  const title = page.getByRole("textbox", { name: "Title" });
  await title.fill("Uncommitted title");
  await button(page, "Add").click();
  await expect(button(page, "Close creation library")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(button(page, "Close creation library")).toBeHidden();
  await expect(title).toHaveValue("Uncommitted title");
  await expect(button(page, "Close utility panel")).toBeFocused();
});

test("pending Fit cancels on an edit while the drawing has no visible height", async ({ page }) => {
  await seedWorkspace(page);
  await page.goto("/");
  const canvas = page.locator(".workbench-canvas");
  const viewport = canvas.locator(".react-flow__viewport");
  await button(page, "Zoom out").click();
  const previous = await viewport.getAttribute("style");
  await canvas.evaluate(element => { element.style.height = "0px"; });
  await button(page, "Fit view").click();
  await button(page, "Add").click();
  await button(page, "Add Cache component").click();
  await expect(page.locator(".react-flow__node-architekt")).toHaveCount(3);
  await canvas.evaluate(async element => {
    element.style.removeProperty("height");
    await new Promise<void>(resolve => new ResizeObserver((_, observer) => {
      observer.disconnect();
      resolve();
    }).observe(element));
  });
  await expect(viewport).toHaveAttribute("style", previous!);
  await button(page, "Fit view").click();
  await expect(viewport).not.toHaveAttribute("style", previous!);
});
