import { handleCreateRequestPost, resolveGeoGuard } from "@/lib/api/local-routes";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const guard = await resolveGeoGuard(request);
  if (guard.response) return guard.response;
  return handleCreateRequestPost(request, guard.allowedCountries);
}
