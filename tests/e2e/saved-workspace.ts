import type { Page } from "@playwright/test";

// Returning workspace for flows that previously relied on the implicit demo.
export async function seedWorkspace(page: Page) {
  await page.addInitScript(() => {
    const key = "architekt:architecture-editor";
    if (localStorage.getItem(key) !== null) return;
    localStorage.setItem(key, JSON.stringify({
      schemaVersion: 5,
      designContext: { title: "", requirementsAndConstraints: "", assumptionsAndOpenQuestions: "", decisionsAndTradeoffs: "" },
      graph: {
        components: [{ id: "api", name: "API", kind: "service" }, { id: "database", name: "Database", kind: "database" }],
        connections: [{ id: "api-to-database", sourceComponentId: "api", targetComponentId: "database", kind: "data-access" }],
        boundaries: [],
      },
      nodePositions: [{ componentId: "api", x: 0, y: 0 }, { componentId: "database", x: 340, y: 0 }],
    }));
  });
}
