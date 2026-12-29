import { handleHealthGet } from "@/lib/api/local-routes";

export const dynamic = "force-dynamic";

export function GET() {
  return handleHealthGet();
}
