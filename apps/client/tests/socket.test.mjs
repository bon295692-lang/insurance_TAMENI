import assert from "node:assert/strict";
import test from "node:test";
import { handleSocketIoRequest } from "../src/lib/api/local-socket.ts";

test("first-party /socket.io/ endpoint completes Engine.IO polling handshake", async () => {
  const handshake = await handleSocketIoRequest(
    new Request("https://insurance-tameni-client.tegaraowner.workers.dev/socket.io/?EIO=4&transport=polling")
  );
  assert.equal(handshake.status, 200);
  const packet = await handshake.text();
  assert.ok(packet.startsWith("0"));
  const open = JSON.parse(packet.slice(1));
  assert.ok(open.sid);
  assert.equal(open.pingInterval, 25000);
  assert.match(handshake.headers.get("set-cookie") || "", /^io=/);
  assert.equal(handshake.headers.get("cache-control"), "no-store");

  const connectPost = await handleSocketIoRequest(
    new Request(
      `https://insurance-tameni-client.tegaraowner.workers.dev/socket.io/?EIO=4&transport=polling&sid=${open.sid}`,
      { method: "POST", body: "40" }
    )
  );
  assert.equal(await connectPost.text(), "ok");

  const connectPoll = await handleSocketIoRequest(
    new Request(
      `https://insurance-tameni-client.tegaraowner.workers.dev/socket.io/?EIO=4&transport=polling&sid=${open.sid}`
    )
  );
  assert.equal(await connectPoll.text(), `40${JSON.stringify({ sid: open.sid })}`);

  const ping = await handleSocketIoRequest(
    new Request(
      `https://insurance-tameni-client.tegaraowner.workers.dev/socket.io/?EIO=4&transport=polling&sid=${open.sid}`,
      { method: "POST", body: "2" }
    )
  );
  assert.equal(await ping.text(), "3");
});

test("socket endpoint rejects unsupported transports/protocol versions as JSON", async () => {
  const badVersion = await handleSocketIoRequest(
    new Request("https://insurance-tameni-client.tegaraowner.workers.dev/socket.io/?EIO=3&transport=polling")
  );
  assert.equal(badVersion.status, 400);
  assert.equal((await badVersion.json()).message, "Unsupported protocol version");

  const badTransport = await handleSocketIoRequest(
    new Request("https://insurance-tameni-client.tegaraowner.workers.dev/socket.io/?EIO=4&transport=websocket")
  );
  assert.equal(badTransport.status, 400);
  assert.equal((await badTransport.json()).message, "Transport unknown");
});
