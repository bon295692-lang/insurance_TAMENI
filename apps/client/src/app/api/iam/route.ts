import {
  handleIamGet,
  handleIamPost,
  resolveGeoGuard,
} from "@/lib/api/local-routes";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const guard = await resolveGeoGuard(request);
  if (guard.response) return guard.response;
  return handleIamGet(request, guard.allowedCountries);
}

export async function POST(request: Request) {
  const guard = await resolveGeoGuard(request);
  if (guard.response) return guard.response;
  return handleIamPost(request, guard.allowedCountries);
}
