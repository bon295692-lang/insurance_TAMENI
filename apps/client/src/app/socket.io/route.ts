import { proxySocketIoRequest } from "@/lib/api/local-socket";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(request: Request) {
  return proxySocketIoRequest(request);
}

export function POST(request: Request) {
  return proxySocketIoRequest(request);
}

export function OPTIONS(request: Request) {
  return proxySocketIoRequest(request);
}

export function PUT(request: Request) {
  return proxySocketIoRequest(request);
}

export function PATCH(request: Request) {
  return proxySocketIoRequest(request);
}

export function DELETE(request: Request) {
  return proxySocketIoRequest(request);
}
