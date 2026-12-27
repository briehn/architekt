import { seedWorkspace } from "./saved-workspace";
import { expect, test, type Locator, type Page } from "@playwright/test";
import demo from "../../docs/demo/url-shortener.architekt.json";

function groupedDiagram() {
  const components = Array.from({ length: 20 }, (_, i) => ({ id: `s${i}`, name: `Service ${i}`, kind: "service" }));
  const connections = Array.from({ length: 27 }, (_, i) => ({
    id: `c${i}`, sourceComponentId: `s${i % 20}`, targetComponentId: `s${(i + (i < 20 ? 1 : 4)) % 20}`, kind: "request-response",
  }));
  const boundaries = [{ id: "top", name: "Top row", memberComponentIds: ["s0", "s1", "s2", "s3"] }];
  const nodePositions = components.map(({ id }, i) => ({ componentId: id, x: (i % 4) * 395 - 100, y: Math.floor(i / 4) * 150 }));
  return { ...demo, graph: { components, connections, boundaries }, nodePositions };
}

async function loadDiagram(page: Page, fixture: typeof demo) {
  await page.addInitScript((value) => localStorage.setItem("architekt:architecture-editor", JSON.stringify(value)), fixture);
  await page.goto("/");
  await expect(page.locator(".react-flow__node-architekt")).toHaveCount(fixture.graph.components.length);
  await expect(page.locator(".react-flow__node-boundary")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [1440, 900]]) {
  for (const theme of ["light", "dark"] as const) {
    test(`Fit keeps the entire URL shortener above open tools at ${width}px in ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ colorScheme: theme });
      await loadDiagram(page, demo);
      await checkFit(page, width, demo.nodePositions);
    });
  }
}

test("Fit includes the top boundary header and bottom row of a dense diagram", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const dense = groupedDiagram();
  await loadDiagram(page, dense);
  await checkFit(page, 320, dense.nodePositions);
});

test("a temporary path clears the intervening row and preserves all links on a dense grouped drawing", async ({ page }) => {
  const dense = groupedDiagram();
  await loadDiagram(page, dense);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const saved = () => page.evaluate(() => localStorage.getItem("architekt:architecture-editor"));
  const before = await saved();
  await button("Structure").click();
  await button("Inspect Service 1 to Service 2").click();
  await button("Start temporary path").click();
  await page.getByLabel("Add a link from Service 2").selectOption("c2");
  await page.getByLabel("Add a link from Service 3").selectOption("c3");
  await button("Fit view").click();
  const current = page.locator(".react-flow__edge.path-current");
  await expect(current).toHaveAccessibleName("Service 3 to Service 4, Request/response");
  await expect(page.locator(".react-flow__edge.path-past")).toHaveCount(2);
  await expect(current.locator(".wire-caption")).toHaveCSS("opacity", "1");
  await expect(page.locator(".react-flow__edge")).toHaveCount(27);
  const obscured = await current.locator(".react-flow__edge-path").evaluate(element => {
    const path = element as SVGPathElement;
    const boxes = [...document.querySelectorAll(".react-flow__node-architekt")].map(node => node.getBoundingClientRect());
    for (let i = 0; i < path.getTotalLength(); i += 5) {
      const p = path.getPointAtLength(i).matrixTransform(path.getScreenCTM()!);
      if (boxes.some(b => p.x > b.left && p.x < b.right && p.y > b.top && p.y < b.bottom)) return true;
    }
    return false;
  });
  expect(obscured).toBe(false);
  await button("Previous step").click();
  await expect(current).toHaveAttribute("data-id", "c2");
  await button("Exit exploration").click();
  await expect(button("Structure")).toBeFocused();
  await expect(button("Undo")).toBeDisabled();
  expect(await saved()).toBe(before);
});

async function checkFit(page: Page, width: number, positions: typeof demo.nodePositions) {
  const viewport = page.locator(".react-flow__viewport");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  for (const action of width < 1024 ? ["Structure", "Analysis", "Add"] : ["Structure", "Analysis"]) {
    const camera = await viewport.getAttribute("style");
    await button(action).click();
    const sheet = page.locator(action === "Add" ? ".workbench-library" : ".workbench-dock");
    await expect(sheet).toBeVisible();
    await expect(viewport).toHaveAttribute("style", camera!);
    await button("Fit view").press("Enter");
    await expect(button("Fit view")).toBeFocused();
    await expect(sheet).toBeVisible();
    await checkVisibleBounds(page, action, positions.length + 1);
    await expect(button("Undo")).toBeDisabled();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("architekt:architecture-editor")!));
    expect(saved.nodePositions).toEqual(positions);
  }
}

test("long titles and enlarged text keep commands visible and keyboard reachable", async ({ page }) => {
  const title = "Long architecture name ".repeat(5).trim();
  await loadDiagram(page, { ...demo, designContext: { ...demo.designContext, title } });
  const header = page.locator("header");
  const group = page.locator(".workbench-shell");
  const commands = ["Undo", "Redo", "Auto-layout", "Fit view", "Add", "Structure", "Analysis", "Examples", "Review", "Generate architecture"];
  for (const width of [320, 390, 768, 1023, 1024, 1100, 1280, 1440]) {
    await page.setViewportSize({ width, height: 768 });
    for (const size of [16, 32]) {
      await page.evaluate((px) => { document.documentElement.style.fontSize = `${px}px`; }, size);
      const controls = commands;
      for (const name of controls) {
        await expect(group.getByRole("button", { name, exact: true })).toBeVisible();
      }
      const rail = page.getByRole("navigation", { name: "Workspace tools" });
      expect(await rail.evaluate(nav => nav.scrollWidth - nav.clientWidth)).toBe(0);
      const geometry = await header.evaluate((bar) => {
        const rect = bar.getBoundingClientRect();
        const actions = bar.querySelector(".workbench-command-actions")!;
        return {
          height: rect.height,
          overflow: actions.scrollWidth - actions.clientWidth,
          outside: Array.from(bar.querySelectorAll("button")).filter((button) => {
            const box = button.getBoundingClientRect();
            return box.width && (box.left < 0 || box.right > innerWidth || box.bottom > rect.bottom || box.width < 32);
          }).map((button) => button.textContent),
        };
      });
      expect(geometry.overflow, `${width}px at ${size}px`).toBe(0);
      expect(geometry.outside).toEqual([]);
      if (size === 16) expect(geometry.height).toBeLessThanOrEqual(width < 1024 ? 128 : 56);
      else expect(geometry.height).toBeLessThan(384);
    }
    await page.getByRole("button", { name: `Open Design Brief: ${title}` }).focus();
    for (const name of commands.slice(2)) {
      await page.keyboard.press("Tab");
      await expect(group.getByRole("button", { name, exact: true })).toBeFocused();
    }
  }
});

async function checkContrast(button: Locator, state: string) {
  const colors = await button.evaluate((element) => {
    const style = getComputedStyle(element);
    return [style.color, style.backgroundColor];
  });
  const luminance = colors.map((color) => {
    // An unexpected transparent background must not pass as black.
    expect(color).toMatch(/^rgb\(\d+, \d+, \d+\)$/);
    const [r, g, b] = color.match(/\d+/g)!.map((part) => {
      const value = Number(part) / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  });
  const ratio = (Math.max(...luminance) + 0.05) / (Math.min(...luminance) + 0.05);
  expect(ratio, `${state} ${colors.join(" on ")}`).toBeGreaterThanOrEqual(4.5);
}

for (const theme of ["light", "dark"] as const) {
  for (const origin of ["Structure", "canvas"] as const) {
    test(`${origin} rename contrast, keyboard save and focus return in ${theme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await seedWorkspace(page);
      await page.goto("/");
      const node = page.locator(".react-flow__node[data-id=api]");
      if (origin === "Structure") {
        await page.getByRole("button", { name: "Structure", exact: true }).press("Enter");
        await page.getByRole("button", { name: "Rename API" }).press("Enter");
      } else await node.dblclick();
      await page.mouse.move(0, 0);
      const input = page.getByRole("textbox", { name: /^Rename / });
      const save = page.getByRole("button", { name: "Save", exact: true });
      await expect(input).toBeFocused();
      await checkContrast(save, "enabled");
      await save.hover();
      await checkContrast(save, "hover");
      await page.mouse.move(0, 0);
      await input.fill("");
      await expect(save).toBeDisabled();
      await checkContrast(save, "disabled");
      await input.fill("Orders");
      await input.press("Tab");
      await expect(save).toBeFocused();
      await expect(save).toHaveCSS("outline-style", "solid");
      await checkContrast(save, "focus");
      await save.press("Enter");
      await expect(node).toContainText("Orders");
      await expect(origin === "Structure" ? page.getByRole("button", { name: "Rename Orders" }) : node.locator(".react-flow__node-default")).toBeFocused();
      await page.getByRole("button", { name: "Undo" }).click();
      await expect(node).toContainText("API");
    });
  }
}

async function checkVisibleBounds(page: Page, action: string, count: number) {
  await expect.poll(() => page.evaluate(({ action, count }) => {
    const sheet = document.querySelector(action === "Add" ? ".workbench-library" : ".workbench-dock")?.getBoundingClientRect();
    const pane = document.querySelector(".workbench-canvas")?.getBoundingClientRect();
    const nodes = [...document.querySelectorAll(".react-flow__node")];
    const focus = document.activeElement?.getAttribute("aria-label");
    if (!pane?.width || !sheet?.height || nodes.length !== count) return { focus, sheet, pane, count: nodes.length };
    const outside = nodes.filter(node => {
      const rect = node.getBoundingClientRect();
      return !rect.width || rect.left < pane.left + 4 || rect.right > pane.right - 4 ||
        rect.top < pane.top + 4 || rect.bottom > pane.bottom - 4 ||
        (rect.left < sheet.right && rect.right > sheet.left && rect.top < sheet.bottom && rect.bottom > sheet.top);
    });
    return outside.length ? { focus, sheet, pane, outside: outside.length } : "inside";
  }, { action, count })).toBe("inside");
}

test("first explicit Fit reads the resized pane before observer delivery", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => {
    let held = false;
    const queue: Array<() => void> = [];
    window.addEventListener("hold-resize", () => { held = true; });
    window.addEventListener("deliver-resize", () => { held = false; queue.splice(0).forEach(send => send()); });
    window.ResizeObserver = class extends ResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        super((entries, observer) => {
          if (held) {
            document.documentElement.dataset.pendingResize = "true";
            queue.push(() => callback(entries, observer));
          } else callback(entries, observer);
        });
      }
    };
  });
  await loadDiagram(page, demo);
  const before = await page.evaluate(() => localStorage.getItem("architekt:architecture-editor"));
  await page.evaluate(() => window.dispatchEvent(new Event("hold-resize")));
  await page.getByRole("button", { name: "Structure", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-pending-resize", "true");
  await page.getByRole("button", { name: "Fit view" }).press("Enter");
  await checkVisibleBounds(page, "Structure", 9);
  await page.evaluate(() => window.dispatchEvent(new Event("deliver-resize")));
  await checkVisibleBounds(page, "Structure", 9);
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  expect(await page.evaluate(() => localStorage.getItem("architekt:architecture-editor"))).toBe(before);
});

test("opening and switching sheets cannot steal an intervening command's focus", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await loadDiagram(page, demo);
  const focused = await page.evaluate(async () => {
    const byName = (name: string) => [...document.querySelectorAll("button")].find(b =>
      (b.getAttribute("aria-label") || b.innerText.trim()) === name)!;
    const targets = [];
    for (const name of ["Structure", "Analysis", "Add"]) {
      byName(name).click();
      await Promise.resolve();
      targets.push(document.activeElement?.getAttribute("aria-label"));
    }
    byName("Fit view").focus();
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    return [...targets, document.activeElement?.getAttribute("aria-label")];
  });
  expect(focused).toEqual(["Close utility panel", "Close utility panel", "Close creation library", "Fit view"]);
  await page.keyboard.press("Enter");
  await checkVisibleBounds(page, "Add", 9);
});
