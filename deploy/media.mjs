import { jwtVerify } from "jose";
export default {
  async fetch(req, env) {
    const token = new URL(req.url).searchParams.get("token");
    if (!token || !env.MEDIA_SECRET) return new Response(null, { status: 403 });
    try {
      const { payload } = await jwtVerify(
        token,
        new TextEncoder().encode(env.MEDIA_SECRET),
        { algorithms: ["HS256"], requiredClaims: ["exp"] },
      );
      if (
        typeof payload.key !== "string" ||
        !/^[0-9a-f-]{36}\.webp$/.test(payload.key)
      )
        throw Error();
      const obj = await env.FOTOS.get(payload.key);
      return new Response(obj?.body || null, {
        status: obj ? 200 : 404,
        headers: {
          "Content-Type": "image/webp",
          "Cache-Control": "private, no-store",
        },
      });
    } catch {
      return new Response(null, { status: 403 });
    }
  },
};
