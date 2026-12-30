import { isEntryCommand } from "../shared/commands";
import { forget, logIn, playerOf } from "./accounts";
import { ensureProfile, saveProfile } from "./player-profile";
import { playerStats } from "./player-stats";
import type { Env } from "./env";
import { command, failure, rejection, roomCode } from "./protocol";
import { GameError } from "../shared/game-error";
import { serveSite } from "./site";
export { GameTable } from "./game-table";
export { MatchQueue } from "./match-queue";

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    try {
      const url = new URL(req.url);
      if (!url.pathname.startsWith("/api/")) return serveSite(req, env);
      const profile = url.pathname === "/api/profile";
      const stats = url.pathname === "/api/stats";
      const login = url.pathname === "/api/login";
      const socket = url.pathname === "/api/game/socket";
      if (url.pathname !== "/api/game" && !socket && !stats && !profile && !login)
        return rejection("invalidRequest", 404);
      const methods = profile
        ? ["POST", "DELETE"]
        : login
          ? ["POST"]
          : socket || stats
            ? ["GET"]
            : ["GET", "POST"];
      if (!methods.includes(req.method))
        return new Response(null, { status: 405, headers: { Allow: methods.join(", ") } });
      if (req.headers.has("origin") && req.headers.get("origin") !== url.origin)
        return rejection("invalidRequest", 403);
      if (socket && req.headers.get("upgrade")?.toLowerCase() !== "websocket")
        return new Response(null, { status: 426 });
      const protocols = req.headers
        .get("sec-websocket-protocol")
        ?.split(",")
        .map((protocol) => protocol.trim());
      const token = socket
        ? protocols?.[0] === "giulietto"
          ? protocols[1]
          : ""
        : req.headers.get("x-player-token");
      if (!token || !/^[0-9a-f-]{36,80}$/i.test(token)) throw new GameError("noSession");
      if (
        !(await env.REQUEST_LIMIT.limit({ key: req.headers.get("cf-connecting-ip") || token }))
          .success
      )
        return rejection("rateLimited", 429);
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
      const device = Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join("");
      const id = await playerOf(env.DB, device);
      if (stats)
        return Response.json(await playerStats(env.DB, id), {
          headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
        });
      if (req.method === "DELETE") {
        await forget(env, id);
        return new Response(null, { status: 204 });
      }
      let body;
      if (req.method === "POST") {
        const raw = await req.text();
        if (raw.length > 2048) throw new GameError("invalidRequest");
        let value;
        try {
          value = JSON.parse(raw);
        } catch {
          throw new GameError("invalidRequest");
        }
        if (login) {
          await logIn(env, id, value);
          return new Response(null, { status: 204 });
        }
        if (profile)
          return Response.json(await saveProfile(env.DB, id, value), {
            headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
          });
        body = command(value);
        if (isEntryCommand(body))
          Object.assign(body, await ensureProfile(env.DB, id, body.name), {
            web: req.headers.has("origin"),
          });
      }
      const headers = new Headers({ "x-player-id": id });
      let response;
      if (body && (body.action === "create" || body.action === "match")) {
        response = await env.MATCHMAKER.getByName("public-v1").fetch("https://internal/", {
          method: "POST",
          headers,
          body: JSON.stringify(body),
        });
      } else {
        const code = roomCode(body?.code ?? url.searchParams.get("code"));
        if (socket) {
          headers.set("Upgrade", "websocket");
          headers.set("Sec-WebSocket-Protocol", "giulietto");
        }
        response = await env.ROOMS.getByName(code).fetch(
          `https://internal/${code}${socket ? "/socket" : ""}`,
          { method: req.method, headers, ...(body ? { body: JSON.stringify(body) } : {}) },
        );
      }
      if (response.status === 101) return response;
      const result = new Response(response.body, response);
      result.headers.set("Cache-Control", "no-store");
      result.headers.set("X-Content-Type-Options", "nosniff");
      return result;
    } catch (error) {
      return failure(error);
    }
  },
};
