import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const adminRoot = path.resolve(here, "..");
const repoRoot = path.resolve(adminRoot, "..", "..");
const read = (relative) => fs.readFileSync(path.join(adminRoot, relative), "utf8");
const readRepo = (relative) => fs.readFileSync(path.join(repoRoot, relative), "utf8");

test("admin session revocation and form deletion are wired to first-party APIs", () => {
  const admins = read("src/pages/AdminsPage.tsx");
  assert.ok(admins.includes("`/admin/admin-sessions/${sessionToRevoke.id}`"));
  assert.ok(admins.includes('method: "DELETE"'));
  assert.ok(admins.includes("sessionToRevoke"));

  const forms = read("src/pages/FormsPage.tsx");
  assert.ok(forms.includes("`/admin/forms/${deleteTarget.id}`"));
  assert.ok(forms.includes('selected.source === "form_submission"'));
  assert.ok(forms.includes('method: "DELETE"'));
});

test("server exposes reference-compatible /api/admin/* aliases with secure guards", () => {
  const compat = readRepo("apps/server/src/admin/admin.compat.controller.ts");
  const compatLower = compat.toLowerCase();
  for (const endpoint of [
    'post("login")',
    'post("logout")',
    'get("verify-session")',
    'get("form-submissions")',
    'get("search-forms")',
    'get("admins")',
    'delete("admins/:username")',
    'get("sessions")',
    'post("change-password")',
    'get("export-cards")',
    'get("export-data-csv")',
    'post("import-data-csv")'
  ]) {
    assert.ok(compatLower.includes(endpoint), `missing compatibility route ${endpoint}`);
  }
  assert.ok(compat.includes("listCards()"));
  assert.ok(compat.includes("cards: result.items"));
  assert.equal(compat.includes("hasFullCardData: false"), false);
  assert.ok(compat.includes("AdminAuthGuard"));
  assert.ok(compat.includes("AdminCsrfGuard"));

  const main = readRepo("apps/server/src/main.ts");
  assert.ok(main.includes('"api/admin/login"'));
  assert.ok(main.includes('"api/admin/verify-session"'));
  assert.ok(main.includes("RequestMethod.ALL"));

  const guard = readRepo("apps/server/src/admin/admin.auth.guard.ts");
  assert.ok(guard.includes("adminAuthMethod"));
  assert.ok(guard.includes("Bearer"));

  const controller = readRepo("apps/server/src/admin/admin.controller.ts");
  assert.ok(controller.includes('@Delete("admin-sessions/:id")'));
  assert.ok(controller.includes('@Patch("forms/:id")'));
  assert.ok(controller.includes('@Delete("forms/:id")'));
  assert.ok(controller.includes('@Post("forms")'));
  assert.ok(controller.includes("clientIpHash"));
});

test("server login throttle and form CRUD services exist", () => {
  const throttle = readRepo("apps/server/src/admin/admin-login-throttle.ts");
  assert.ok(throttle.includes("maxAttempts = 5"));
  assert.ok(throttle.includes("retryAfterSeconds"));
  const service = readRepo("apps/server/src/admin/admin.service.ts");
  for (const method of [
    "createFormSubmission",
    "updateFormSubmission",
    "deleteFormSubmission",
    "searchFormSubmissions",
    "revokeAdminSession",
    "deleteAdminByUsername"
  ]) {
    assert.ok(service.includes(`async ${method}`), `missing service method ${method}`);
  }
  assert.ok(service.includes("ADMIN_LOGIN_RATE_LIMITED"));
  assert.ok(service.includes("dummyPasswordHash"));
});

test("server Socket.IO gateway registers the reference admin and client event contracts", () => {
  const gateway = readRepo("apps/server/src/realtime/socket.gateway.ts");
  const events = [
    "admin:addPreference",
    "admin:archiveUser",
    "admin:archivedUsers",
    "admin:auth:error",
    "admin:blockUser",
    "admin:blockUser:error",
    "admin:blockUser:success",
    "admin:blockedIps",
    "admin:blockedIps:unblocked",
    "admin:clearAllData",
    "admin:clearAllData:error",
    "admin:clearAllData:success",
    "admin:deleteConnectedUser",
    "admin:deleteConnectedUser:success",
    "admin:deleteMultipleUserSessions",
    "admin:deleteUserSession",
    "admin:getArchivedUsers",
    "admin:getBlockedIps",
    "admin:getBlockedIps:error",
    "admin:getChatHistory",
    "admin:getConnectedUsers",
    "admin:getLabSpStates",
    "admin:getPreferences",
    "admin:getSessions",
    "admin:getSiteSettings",
    "admin:getUpdates",
    "admin:getUsersWithSubmissions",
    "admin:labSpCommand",
    "admin:labSpCommand:error",
    "admin:labSpCommand:success",
    "admin:labSpStates",
    "admin:labSpUpdate",
    "admin:markUserAsViewed",
    "admin:preferences",
    "admin:redirectUser",
    "admin:removePreference",
    "admin:reportUser",
    "admin:sessions",
    "admin:siteSettings",
    "admin:unarchiveUser",
    "admin:unblockIp",
    "admin:unblockIp:error",
    "admin:unblockIp:success",
    "admin:updateFormSubmission",
    "admin:updateFormSubmission:error",
    "admin:updateFormSubmission:success",
    "admin:updateSiteSettings",
    "admin:userArchived",
    "admin:userBlocked",
    "admin:userUnarchived",
    "admin:userUnviewed",
    "admin:userViewed",
    "admin:usersWithSubmissions",
    "admin:usersWithSubmissions:error",
    "booking:update",
    "chat:message",
    "csrf:token",
    "form:submission",
    "live:update",
    "nafath:submitted",
    "otp:duplicateAttempt",
    "otp:received",
    "payment:duplicateAttempt",
    "payment:update",
    "pin:received",
    "site:publicSettings",
    "user:blocked",
    "user:connected",
    "user:getChatHistory",
    "user:join",
    "user:pageNavigation",
    "user:statusUpdate",
    "user:typingStatus",
    "user:uuidAssigned"
  ];
  for (const event of events) assert.ok(gateway.includes(`"${event}"`), `missing socket event contract: ${event}`);
  assert.ok(gateway.includes("new Server("));
  assert.ok(gateway.includes('path: "/socket.io"'));
  assert.ok(gateway.includes("adminToken"));
});
