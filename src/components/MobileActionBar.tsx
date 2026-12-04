import Link from "next/link";
import { getSite } from "@/lib/settings";
import { telHref, waHref } from "@/lib/format";
import { Phone, WhatsApp } from "./icons";

/** Thumb-reachable actions on phones; a quiet WhatsApp button on larger screens. */
export async function MobileActionBar() {
  const site = await getSite();
  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-[auto_auto_1fr] gap-2 border-t border-line bg-white/95 p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden">
        <a href={telHref(site.phone)} className="btn-outline h-11 px-3.5 text-[14px]"><Phone className="size-4" /><span className="max-[359px]:sr-only">Call</span></a>
        <a href={waHref(site.whatsapp)} target="_blank" rel="noopener noreferrer" className="btn-outline h-11 px-3.5 text-[14px]">
          <WhatsApp className="size-4 text-[#1fa855]" /><span className="max-[359px]:sr-only">WhatsApp</span>
        </a>
        <Link href="/apply" className="btn h-11 px-3 text-[14px]">Apply now</Link>
      </div>
      <a
        href={waHref(site.whatsapp)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with us on WhatsApp"
        className="fixed right-5 bottom-5 z-40 hidden h-12 items-center gap-2 rounded-full border border-line bg-white pr-5 pl-4 text-[14px] font-medium shadow-lg shadow-ink/10 transition-colors hover:border-ink/25 md:flex"
      >
        <WhatsApp className="size-5 text-[#1fa855]" />
        Chat with us
      </a>
    </>
  );
}
