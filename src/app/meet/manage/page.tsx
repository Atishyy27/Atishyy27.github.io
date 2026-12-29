import type { Metadata } from "next";
import Manage from "@/components/Manage";
import { seo } from "@/lib/seo";

export const metadata: Metadata = { ...seo("/meet/manage/", "Booking controls", "Private."), robots: { index: false, follow: false } };

// Runs while the page is still being read, before any analytics can load: takes the key out of the
// address, and marks this browser as his own, so nothing he does here or elsewhere is logged.
const TAKE_KEY = `(function(){try{var k=(location.hash.match(/^#k=([a-z0-9]{20,64})$/)||[])[1];if(k){localStorage.setItem("aj-booking-key",k);localStorage.setItem("atishay-me","1")}if(location.hash)history.replaceState(null,"",location.pathname)}catch(e){}})()`;

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-md px-5 pb-8 pt-24">
      <script dangerouslySetInnerHTML={{ __html: TAKE_KEY }} />
      <Manage />
    </main>
  );
}
