import { generateSupervisionPresentation } from "@/lib/generate-presentation";
import { resolveSiteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const pdf = await generateSupervisionPresentation(resolveSiteUrl(request.headers));
    return new Response(pdf, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": "attachment; filename=SpendWise-Supervision-Presentation.pdf",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return Response.json({ ok: false, message: "Presentation generation unavailable" }, { status: 500 });
  }
}
