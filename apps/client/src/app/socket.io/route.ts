import { resolveGeoGuard } from "@/lib/api/local-routes";
import { proxySocketIoRequest } from "@/lib/api/local-socket";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function guardedProxy(request: Request): Promise<Response> {
  const guard = await resolveGeoGuard(request);
  if (guard.response) return guard.response;
  return proxySocketIoRequest(request);
}

export function GET(request: Request) {
  return guardedProxy(request);
}

export function POST(request: Request) {
  return guardedProxy(request);
}

export function OPTIONS(request: Request) {
  return proxySocketIoRequest(request);
}

export function PUT(request: Request) {
  return guardedProxy(request);
}

export function PATCH(request: Request) {
  return guardedProxy(request);
}

export function DELETE(request: Request) {
  return guardedProxy(request);
}
