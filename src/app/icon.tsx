import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <svg width="512" height="512" viewBox="0 0 32 32">
        <rect width="32" height="32" rx="7" fill="#0f4c8a" />
        <path d="M11.5 23V9.5h9" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M11.5 16.2h6.5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="22" cy="21.5" r="1.9" fill="#fff" opacity=".8" />
      </svg>
    ),
    size,
  );
}
