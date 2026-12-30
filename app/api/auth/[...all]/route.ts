import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";

const handlers = toNextJsHandler(auth.handler);

function isAdminPluginRoute(request: Request) {
  const pathname = new URL(request.url).pathname;
  return pathname === "/api/auth/admin" || pathname.startsWith("/api/auth/admin/");
}

export async function GET(request: Request) {
  if (isAdminPluginRoute(request)) return new Response(null, { status: 404 });
  return handlers.GET(request);
}

export async function POST(request: Request) {
  if (isAdminPluginRoute(request)) return new Response(null, { status: 404 });
  return handlers.POST(request);
}
