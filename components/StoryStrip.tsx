// Three-panel comic. Artwork lives in public/comic/; replace a file there to swap in a sharper copy.
import Image from "next/image";

const PANELS = [
  { src: "/comic/panel-1.png", w: 800, h: 447, alt: "A client cat at her desk typing a request on a laptop", caption: <span className="serif">“Need a café site like Zomato, ~20k, by Friday?”</span> },
  { src: "/comic/panel-2.png", w: 279, h: 157, alt: "A worried designer cat at a cluttered desk with flying papers", caption: <>So ambiguous… <strong className="text-accent">“Let’s use BriefReady!”</strong></> },
  { src: "/comic/panel-3.png", w: 279, h: 157, alt: "A relaxed cat in sunglasses holding a flower beside her laptop", caption: <>Every point confirmed: cool, calm, and ready.</> },
];

export function StoryStrip() {
  return (
    <ol aria-label="How BriefReady helps" className="mt-5 flex flex-col gap-4 rounded-[3px] border border-dashed border-rule p-3">
      {PANELS.map((p) => (
        <li key={p.src} className="overflow-hidden rounded-[3px] border border-dashed border-rule bg-sheet">
          <Image src={p.src} width={p.w} height={p.h} alt={p.alt} unoptimized className="block aspect-video w-full bg-white object-cover" />
          <p className="border-t border-dashed border-rule px-3 py-2 text-sm text-ink-soft">{p.caption}</p>
        </li>
      ))}
    </ol>
  );
}
