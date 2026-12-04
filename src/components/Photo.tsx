import fs from "node:fs";
import path from "node:path";
import Image from "next/image";
import { User } from "./icons";

const EXTS = ["jpg", "jpeg", "webp", "png", "svg"];

/**
 * Shows public/images/<name>.<ext>. A real photo (jpg/webp/png) wins over the bundled SVG
 * illustration, so you can drop in your own photo later with no code change.
 */
export function Photo({
  name,
  alt,
  className = "",
  sizes = "(min-width: 1024px) 50vw, 100vw",
  priority = false,
  fit = "cover",
}: {
  name: string; // without extension, e.g. "hero"
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
  fit?: "cover" | "contain";
}) {
  const dir = path.join(process.cwd(), "public", "images");
  const file = EXTS.map((e) => `${name}.${e}`).find((f) => fs.existsSync(path.join(dir, f)));

  return (
    <div className={`relative overflow-hidden bg-brand-50 ${className}`}>
      {file ? (
        <Image
          src={`/images/${file}`}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          unoptimized={file.endsWith(".svg")}
          className={fit === "contain" ? "object-contain p-2" : "object-cover"}
        />
      ) : (
        <div className="absolute inset-0 grid place-items-center text-brand-600/40">
          <User className="size-14" strokeWidth={1.25} />
        </div>
      )}
    </div>
  );
}
