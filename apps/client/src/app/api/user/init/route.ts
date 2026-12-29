import {
  handleUserInitGet,
  handleUserInitPost,
} from "@/lib/api/local-routes";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return handleUserInitGet(request);
}

export function POST(request: Request) {
  return handleUserInitPost(request);
}
