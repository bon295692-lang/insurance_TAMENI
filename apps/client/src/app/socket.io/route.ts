import { handleSocketIoRequest } from "@/lib/api/local-socket";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return handleSocketIoRequest(request);
}

export function POST(request: Request) {
  return handleSocketIoRequest(request);
}

export function OPTIONS(request: Request) {
  return handleSocketIoRequest(request);
}
