import QRCode from "qrcode";
import { resolveSiteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const png = await QRCode.toBuffer(resolveSiteUrl(request.headers), {
      type: "png",
      width: 1024,
      margin: 4,
      errorCorrectionLevel: "H",
      color: { dark: "#090B0F", light: "#FFFFFF" },
    });
    return new Response(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": "attachment; filename=SpendWise-Website-QR.png",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch {
    return Response.json({ ok: false, message: "QR generation unavailable" }, { status: 500 });
  }
}
