import { handleIamGet, handleIamPost } from "@/lib/api/local-routes";

export const dynamic = "force-dynamic";

export function GET() {
  return handleIamGet();
}

export function POST(request: Request) {
  return handleIamPost(request);
}
