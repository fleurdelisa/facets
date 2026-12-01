import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPage, renderBody } from "@/lib/content";

// The home page is content/index.md, as it was on the Nuxt site.

export const metadata: Metadata = { title: { absolute: "fleurdelisa · a digital garden" } };

export default function Home() {
  const page = getPage([]);
  if (!page) notFound();

  return (
    <article>
      <header className="page-head">
        <h1>{page.title}</h1>
      </header>
      <div className="prose" dangerouslySetInnerHTML={{ __html: renderBody(page.body) }} />
    </article>
  );
}
