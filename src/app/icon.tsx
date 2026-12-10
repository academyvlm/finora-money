import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

/** Favicon / app icon: the "F" emblem from the brand logo on a white tile. */
export default async function Icon() {
  const mark = await readFile(join(process.cwd(), "public/images/logo-mark.png"));
  const src = `data:image/png;base64,${mark.toString("base64")}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#fff", borderRadius: 112 }}>
        <img src={src} width={440} height={440} alt="" />
      </div>
    ),
    size,
  );
}
