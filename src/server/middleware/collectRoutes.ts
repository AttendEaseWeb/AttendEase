import type { Application } from "express";

export interface RegisteredRoute { method: string; path: string; }

function mountOf(layer: any): string {
  const src: string = layer?.regexp?.source ?? "";
  const m = /^\^\\\/([^\\/?(]+)/.exec(src);
  return m ? "/" + m[1] : "";
}
function join(a: string, b: string): string {
  if (!a) return b || "/";
  if (!b || b === "/") return a || "/";
  return (a.replace(/\/+$/, "") + "/" + b.replace(/^\/+/, "")).replace(/\/+$/, "") || "/";
}
function walk(router: any, prefix: string, out: RegisteredRoute[]) {
  for (const layer of router?.stack ?? []) {
    if (layer.route) {
      const raw = layer.route.path;
      const paths = Array.isArray(raw) ? raw : [raw];
      for (const p of paths) {
        for (const m of Object.keys(layer.route.methods ?? {})) {
          out.push({ method: m.toUpperCase(), path: join(prefix, String(p)) });
        }
      }
    } else if (layer.name === "router" && layer.handle?.stack) {
      walk(layer.handle, join(prefix, mountOf(layer)), out);
    }
  }
}
export function collectRoutes(app: Application): RegisteredRoute[] {
  const out: RegisteredRoute[] = [];
  const router: any = (app as any)._router ?? (app as any).router;
  walk(router, "", out);
  return out.filter((r) => r.path.startsWith("/api")).sort((a, b) => (a.path + a.method).localeCompare(b.path + b.method));
}
export function keyOf(r: RegisteredRoute): string { return `${r.method} ${r.path}`; }
