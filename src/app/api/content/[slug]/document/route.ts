import { getContent } from "@/server/content";
import { handle, HttpError } from "@/server/http";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return handle(async () => {
    const { slug } = await params;
    const item = await getContent(slug);
    if (!item || item.meta.attachment !== "true") throw new HttpError(404, "Document not found.");
    const date = item.meta.date ? `Published or scheduled date: ${item.meta.date}\n\n` : "";
    return new Response(`Alderwick University · Thesis demonstration\n\n${item.title}\n\n${date}${item.description}\n\n${item.body}\n`, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="${item.slug}.txt"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
}

