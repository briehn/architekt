import type { ArchitectureComponentKind } from "../domain/architecture-component";

// The silhouette is shared by the library, canvas and inspector. Text carries
// the classification, including Generic and External service.
const face = "var(--mark-face, var(--surface-subtle))";

const drawings = {
  client: <><path fill={face} d="M4 5h32v23H4z"/><path d="M4 22h32M17 28l-2 6m8-6 2 6M10 34h20M9 15l5-5m0 7 3-3"/></>,
  service: <><path fill={face} d="M3 11 20 3l17 8-17 8Z"/><path d="M3 11v6l17 8 17-8v-6M20 19v6m6-6 6-3M3 21v5l17 8 17-8v-5M20 29v5m6-6 6-3"/></>,
  database: <><ellipse cx="20" cy="9" rx="15" ry="6" fill={face}/><path d="M5 9v22a15 6 0 0 0 30 0V9M5 20a15 6 0 0 0 30 0M10 18l3 1m-3 10 3 1"/></>,
  cache: <><path fill={face} d="M4 10 20 3l16 7-16 8Z"/><path d="m4 16 16 8 16-8M4 22l16 8 16-8M4 28l16 8 16-8m-21-17 5-2 5 2"/></>,
  gateway: <><path d="M5 12 20 4l15 8v15l-15 9-15-9Z" fill={face}/><path d="M5 12l15 8 15-8M20 20v16M4 20l9 5-3-5m3 5-5 1m18-1 9-5m-4-1 4 1-2 4"/></>,
  queue: <g fill={face}>{[0,9,18].map(x => <path key={x} transform={`translate(${x} 0)`} d="M3 13 18 5v22L3 35Z"/>)}</g>,
  storage: <><path d="M4 23 10 7h20l6 16v10H4z" fill={face}/><path d="M4 23h32M9 28h3m4 0h1M12 18h16"/></>,
  "external-service": <><path d="M18 9H6v25h25V22" fill={face}/><path d="M16 24 34 6H23m11 0v11"/></>,
  generic: <><path d="M4 12 20 4l16 8v17l-16 8-16-8Z" fill={face}/><path d="M4 12l16 8 16-8m-16 8v17"/></>,
};

export function ComponentMark({ kind, size = 32 }: {
  kind: ArchitectureComponentKind;
  size?: number;
}) {
  return <svg className="component-mark" width={size} height={size} viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true" focusable="false">{drawings[kind]}</svg>;
}
