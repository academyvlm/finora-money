import Image from "next/image";
import Link from "next/link";
import { SITE } from "@/config/site";
import logo from "../../public/images/logo.png";
import logoMark from "../../public/images/logo-mark.png";

/** The "F" emblem on its own, for tight spots such as the admin sidebar. */
export function LogoMark({ className = "" }: { className?: string }) {
  return <Image src={logoMark} alt="" aria-hidden className={`object-contain ${className}`} sizes="64px" />;
}

/** The full Finora Money logo. `light` sits it on a white tile so it reads on dark backgrounds. */
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link
      href="/"
      aria-label={`${SITE.brand} home`}
      className={`flex shrink-0 items-center ${light ? "w-fit rounded-(--radius-ui) bg-white px-4 py-3" : ""}`}
    >
      <Image
        src={logo}
        alt={SITE.brand}
        preload={!light}
        sizes={light ? "120px" : "90px"}
        className={light ? "h-20 w-auto" : "h-14 w-auto"}
      />
    </Link>
  );
}
