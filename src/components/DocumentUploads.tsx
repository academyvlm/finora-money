"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { uploadDocument } from "@/app/actions";
import { DOC_KINDS, DOC_MAX_BYTES } from "@/lib/forms";
import { fmtIST } from "@/lib/format";
import { Check, FileText } from "./icons";

export type UploadedDoc = { kind: string; fileName: string; size: number; createdAt: number };

const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Phone photos are often 3–8 MB: shrink big images to a 2000px JPEG before uploading. PDFs are sent as they are. */
async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size < 1.5 * 1024 * 1024) return file;
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.85));
  return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
}

export function DocumentUploads({ docs, selfie }: { docs: UploadedDoc[]; selfie: boolean }) {
  const done = DOC_KINDS.filter((d) => docs.some((u) => u.kind === d.key)).length;
  return (
    <section id="documents" className="scroll-mt-24 overflow-hidden rounded-2xl border border-line bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-6">
        <div>
          <h2 className="text-[19px] font-bold">KYC documents</h2>
          <p className="mt-0.5 text-[13.5px] text-muted">Upload clear photos or PDFs (JPG, PNG or PDF, up to 4 MB each).</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-[12.5px] font-semibold ${done === DOC_KINDS.length ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-900"}`}>
          {done} of {DOC_KINDS.length} uploaded
        </span>
      </div>
      <ul className="divide-y divide-line">
        <li className="flex items-center gap-4 px-6 py-4">
          <span className={`grid size-10 shrink-0 place-items-center rounded-full ${selfie ? "bg-green-100 text-ok" : "bg-paper text-muted"}`}>
            <Check className="size-5" strokeWidth={3} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14.5px] font-semibold">Live photo</p>
            <p className="text-[12.5px] text-muted">{selfie ? "Taken during your application" : "Not taken yet"}</p>
          </div>
        </li>
        {DOC_KINDS.map((d) => (
          <DocRow key={d.key} kind={d.key} label={d.label} hint={d.hint} doc={docs.find((u) => u.kind === d.key)} />
        ))}
      </ul>
    </section>
  );
}

function DocRow({ kind, label, hint, doc }: { kind: string; label: string; hint: string; doc?: UploadedDoc }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [justDone, setJustDone] = useState(false);
  const [pending, startTransition] = useTransition();

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (!picked) return;
    setError("");
    startTransition(async () => {
      const file = await shrink(picked);
      if (file.size > DOC_MAX_BYTES) return setError("This file is larger than 4 MB. Please upload a smaller file.");
      const form = new FormData();
      form.set("kind", kind);
      form.set("file", file);
      const res = await uploadDocument(form);
      if (!res.ok) return setError(res.error);
      setJustDone(true);
      router.refresh();
    });
  }

  return (
    <li className="flex flex-wrap items-center gap-4 px-6 py-4">
      <span className={`grid size-10 shrink-0 place-items-center rounded-full ${doc ? "bg-green-100 text-ok" : "bg-brand-50 text-brand-600"}`}>
        {doc ? <Check className={`size-5 ${justDone ? "anim-pop" : ""}`} strokeWidth={3} /> : <FileText className="size-5" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14.5px] font-semibold">{label}</p>
        <p className="truncate text-[12.5px] text-muted">
          {doc ? `${doc.fileName} · ${kb(doc.size)} · ${fmtIST(doc.createdAt)}` : hint}
        </p>
        {error && <p role="alert" className="mt-1 text-[12.5px] text-red-700">{error}</p>}
      </div>
      <label className={`${doc ? "btn-outline" : "btn"} h-10 cursor-pointer px-4 text-[13.5px] ${pending ? "pointer-events-none opacity-60" : ""}`}>
        {pending ? "Uploading…" : doc ? "Replace" : "Upload"}
        <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" onChange={onFile} disabled={pending} />
      </label>
    </li>
  );
}
