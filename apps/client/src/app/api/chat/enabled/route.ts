import {
  handleChatEnabledGet,
  handleChatEnabledPost,
  resolveGeoGuard,
} from "@/lib/api/local-routes";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const guard = await resolveGeoGuard(request);
  if (guard.response) return guard.response;
  return handleChatEnabledGet(request, guard.allowedCountries);
}

export async function POST(request: Request) {
  const guard = await resolveGeoGuard(request);
  if (guard.response) return guard.response;
  return handleChatEnabledPost(request, guard.allowedCountries);
}
