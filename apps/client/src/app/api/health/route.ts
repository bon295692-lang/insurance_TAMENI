import { handleHealthGet, resolveGeoGuard } from "@/lib/api/local-routes";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const guard = await resolveGeoGuard(request);
  if (guard.response) return guard.response;
  return handleHealthGet(request, guard.allowedCountries);
}
