"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { saveSelfie } from "@/app/actions";
import { Check, User } from "./icons";

type Mode = "idle" | "starting" | "live" | "preview" | "done";

const SIZE = 480; // saved photo is 480×480 JPEG, ~40 KB

/** Draws the centre square of a video frame or image onto a canvas and returns a JPEG data URL. */
function toJpeg(src: CanvasImageSource, w: number, h: number, mirror: boolean) {
  const c = document.createElement("canvas");
  c.width = c.height = SIZE;
  const ctx = c.getContext("2d")!;
  const side = Math.min(w, h);
  if (mirror) {
    ctx.translate(SIZE, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(src, (w - side) / 2, (h - side) / 2, side, side, 0, 0, SIZE, SIZE);
  return c.toDataURL("image/jpeg", 0.85);
}

/**
 * Live photo verification: opens the front camera, the applicant lines their face up and takes a photo,
 * which is saved on the server against their verified mobile number. If the browser can't open the camera,
 * the phone's own camera app is offered instead.
 */
export function SelfieCapture({ done, onDone }: { done: boolean; onDone: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [mode, setMode] = useState<Mode>(done ? "done" : "idle");
  const [shot, setShot] = useState("");
  const [error, setError] = useState("");
  const [fallback, setFallback] = useState(false);
  const [pending, startTransition] = useTransition();

  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };
  useEffect(() => stop, []);

  async function openCamera() {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setFallback(true);
      return setError("Your browser can't open the camera here. Use the button below to take a photo instead.");
    }
    setMode("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 720 } }, audio: false });
      streamRef.current = stream;
      setMode("live");
      // The <video> mounts with mode "live"; attach on the next frame.
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
    } catch {
      setMode("idle");
      setFallback(true);
      setError("Camera access was blocked. Allow camera access in your browser settings, or take a photo with your phone camera below.");
    }
  }

  function capture() {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    setShot(toJpeg(v, v.videoWidth, v.videoHeight, true));
    stop();
    setMode("preview");
  }

  function fromFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f || !f.type.startsWith("image/")) return;
    const img = new Image();
    img.onload = () => {
      setShot(toJpeg(img, img.naturalWidth, img.naturalHeight, false));
      URL.revokeObjectURL(img.src);
      setError("");
      setMode("preview");
    };
    img.src = URL.createObjectURL(f);
  }

  function confirm() {
    startTransition(async () => {
      const res = await saveSelfie(shot);
      if (!res.ok) return setError(res.error);
      setMode("done");
      onDone();
    });
  }

  function retake() {
    setShot("");
    void openCamera();
  }

  return (
    <div className="space-y-4">
      <div className="relative mx-auto aspect-square w-full max-w-[300px] overflow-hidden rounded-2xl bg-brand-950">
        {mode === "live" || mode === "starting" ? (
          <>
            <video ref={videoRef} playsInline muted className="size-full -scale-x-100 object-cover" />
            {/* face guide */}
            <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
              <div className="h-[72%] w-[56%] rounded-[50%] border-[3px] border-dashed border-white/80 shadow-[0_0_0_999px_rgb(7_31_59/0.45)]" />
            </div>
            <span aria-hidden className="anim-scanline pointer-events-none absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-sky-300 to-transparent" />
            {mode === "starting" && <p className="absolute inset-0 grid place-items-center text-[14px] text-white/80">Opening camera…</p>}
          </>
        ) : shot ? (
          // eslint-disable-next-line @next/next/no-img-element -- local data URL preview
          <img src={shot} alt="Your live photo" className="size-full object-cover" />
        ) : (
          <div className="grid size-full place-items-center text-white/70">
            {mode === "done" ? (
              <div className="text-center">
                <span className="anim-pop mx-auto grid size-16 place-items-center rounded-full bg-ok text-white"><Check className="size-8" strokeWidth={3} /></span>
                <p className="mt-3 text-[14px] font-semibold text-white">Photo verified</p>
              </div>
            ) : (
              <User className="size-24 opacity-60" />
            )}
          </div>
        )}
        {mode === "done" && shot && (
          <span className="anim-pop absolute right-3 bottom-3 grid size-10 place-items-center rounded-full bg-ok text-white shadow-lg"><Check className="size-5" strokeWidth={3} /></span>
        )}
      </div>

      {mode === "idle" && (
        <ul className="mx-auto max-w-sm space-y-1.5 text-[13px] text-muted">
          {["Sit in good light, facing the camera", "Remove glasses, cap or mask", "Keep only your face inside the oval"].map((t) => (
            <li key={t} className="flex items-center gap-2"><Check className="size-3.5 shrink-0 text-ok" strokeWidth={3} />{t}</li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap justify-center gap-2">
        {mode === "idle" && <button type="button" onClick={openCamera} className="btn px-6">Open camera</button>}
        {mode === "live" && <button type="button" onClick={capture} className="btn px-6">Take photo</button>}
        {mode === "preview" && (
          <>
            <button type="button" onClick={retake} disabled={pending} className="btn-outline px-5">Retake</button>
            <button type="button" onClick={confirm} disabled={pending} className="btn px-6">{pending ? "Verifying…" : "Use this photo"}</button>
          </>
        )}
        {mode === "done" && (
          <button type="button" onClick={retake} className="text-[13px] font-semibold text-brand-600 hover:underline">Retake photo</button>
        )}
      </div>

      {fallback && mode === "idle" && (
        <label className="btn-outline mx-auto flex w-fit cursor-pointer px-5">
          Take photo with phone camera
          <input type="file" accept="image/*" capture="user" className="sr-only" onChange={fromFile} />
        </label>
      )}
      {error && <p role="alert" className="text-center text-[13px] text-red-700">{error}</p>}
    </div>
  );
}
