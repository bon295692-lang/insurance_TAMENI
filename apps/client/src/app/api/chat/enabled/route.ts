import {
  handleChatEnabledGet,
  handleChatEnabledPost,
} from "@/lib/api/local-routes";

export const dynamic = "force-dynamic";

export function GET() {
  return handleChatEnabledGet();
}

export function POST() {
  return handleChatEnabledPost();
}
