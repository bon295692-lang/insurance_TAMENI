import { handleCreateRequestPost } from "@/lib/api/local-routes";

export const dynamic = "force-dynamic";

export function POST(request: Request) {
  return handleCreateRequestPost(request);
}
