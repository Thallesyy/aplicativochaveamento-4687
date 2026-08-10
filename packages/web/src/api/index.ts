import type { RouterClient } from "@orpc/server";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { createApp } from "./__core/app";
import { auth } from "./auth";
import { s3, S3_BUCKET } from "./lib/s3";
import { ping } from "./routes/ping";
import { tournaments } from "./routes/tournaments";
import { uploads } from "./routes/uploads";

export const router = {
  ping,
  tournaments,
  uploads,
};

export type AppRouter = typeof router;
/** Typed client for the router — used by the web and mobile api clients. */
export type AppRouterClient = RouterClient<AppRouter>;

const app = createApp(router);

app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));

/**
 * Proxy same-origin dos escudos guardados no storage. Precisa ser same-origin
 * para o export em PNG/PDF (html-to-image) não sujar o canvas.
 */
app.get("/api/files/*", async (c) => {
  const key = decodeURIComponent(c.req.path.replace("/api/files/", ""));
  if (!key || key.includes("..")) return c.json({ error: "invalid key" }, 400);
  try {
    const object = await s3.send(new GetObjectCommand({ Bucket: S3_BUCKET, Key: key }));
    const body = await object.Body?.transformToByteArray();
    if (!body) return c.json({ error: "not found" }, 404);
    return c.body(body as unknown as ArrayBuffer, 200, {
      "Content-Type": object.ContentType ?? "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
    });
  } catch {
    return c.json({ error: "not found" }, 404);
  }
});

export default app;
