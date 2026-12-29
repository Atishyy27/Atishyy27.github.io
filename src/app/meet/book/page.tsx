import type { Metadata } from "next";
import Book from "@/components/Book";
import { seo } from "@/lib/seo";

export const metadata: Metadata = seo("/meet/book/", "Book a call with Atishay Jain", "Pick a free half hour. It goes straight into both our calendars.");

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-md px-5 pb-8 pt-24">
      <Book />
    </main>
  );
}
