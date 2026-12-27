import { seedWorkspace } from "./saved-workspace";
import { expect, test } from "@playwright/test";

test("workbench and API carry the framing, MIME and privacy policy without blocking Voice", async ({ page }) => {
  const violations: string[] = [];
  page.on("console", (message) => {
    if (/Content Security Policy|Permissions Policy violation/i.test(message.text())) violations.push(message.text());
  });
  await seedWorkspace(page);
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  const api = await page.request.get("/api/ai-access/status");
  expect(api.headers()["cache-control"]).toContain("no-store");
  for (const headers of [response!.headers(), api.headers()]) {
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("no-referrer");
    expect(headers["permissions-policy"]).toBe("camera=(), geolocation=(), microphone=(self)");
    expect(headers["content-security-policy"]).toBe("frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'");
  }
  await expect(page.locator(".react-flow__node-architekt")).toHaveCount(2);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("button", { name: "Add Service component" }).click();
  await expect(page.locator(".react-flow__node-architekt")).toHaveCount(3);
  const allowed = await page.evaluate(() => {
    const policy = (document as Document & { featurePolicy: { allowsFeature(name: string): boolean } }).featurePolicy;
    return ["microphone", "camera", "geolocation"].map((feature) => policy.allowsFeature(feature));
  });
  expect(allowed).toEqual([true, false, false]);

  // PNG export resolves relative font paths against the stylesheet in a temporary document.
  await page.getByRole("button", { name: /^Open Design Brief:/ }).click();
  const fontResponses: number[] = [];
  page.on("response", (resource) => {
    if (resource.request().resourceType() === "fetch" && /\.woff2(\?|$)/.test(resource.url())) {
      fontResponses.push(resource.status());
    }
  });
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export PNG" }).click(),
  ]);
  expect(await download.failure()).toBeNull();
  expect(fontResponses.length).toBeGreaterThan(0);
  expect(new Set(fontResponses)).toEqual(new Set([200]));

  // A real browser POST must retain Origin under the page policy. An empty object
  // cannot redeem an invite, even if a local server has paid settings configured.
  const [post, status] = await Promise.all([
    page.waitForRequest((request) => request.method() === "POST" && request.url().endsWith("/api/ai-access/redeem")),
    page.evaluate(async () => (await fetch("/api/ai-access/redeem", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: "{}", cache: "no-store",
    })).status),
  ]);
  expect(await post.headerValue("origin")).toBe(new URL(page.url()).origin);
  expect([400, 403, 503]).toContain(status);
  expect(violations).toEqual([]);
});
