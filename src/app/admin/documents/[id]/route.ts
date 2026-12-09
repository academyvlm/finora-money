import { isAdminSession } from "@/lib/admin";
import { getDocument } from "@/lib/store";

/** Serves a customer's selfie or KYC document to a logged-in admin only. */
export async function GET(_req: Request, ctx: RouteContext<"/admin/documents/[id]">) {
  if (!(await isAdminSession())) return new Response("Not found", { status: 404 });
  const id = Number((await ctx.params).id);
  const doc = Number.isInteger(id) && id > 0 ? getDocument(id) : undefined;
  if (!doc) return new Response("Not found", { status: 404 });
  const name = `${doc.phone}-${doc.kind}-${doc.fileName}`.replace(/[^\w.-]/g, "_");
  return new Response(new Uint8Array(doc.data), {
    headers: {
      "Content-Type": doc.mime,
      "Content-Disposition": `inline; filename="${name}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
