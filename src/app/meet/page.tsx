import type { Metadata } from "next";
import Meet from "@/components/Meet";
import MeetQr from "@/components/MeetQr";
import MeetWork from "@/components/MeetWork";
import { seo } from "@/lib/seo";

export const metadata: Metadata = seo(
  "/meet/",
  "Atishay Jain: nice to meet you",
  "Who I am in one screen, and how to stay in touch."
);

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-md px-5 pb-8 pt-24">
      <Meet />
      <MeetWork />
      <MeetQr />
    </main>
  );
}
