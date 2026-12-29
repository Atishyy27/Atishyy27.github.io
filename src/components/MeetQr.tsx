"use client";

import { useState } from "react";

export default function MeetQr() {
  const [on, setOn] = useState(false);
  return (
    <div data-w="meet-qr" className="mt-10 border-t border-[var(--line)] pt-4">
      <button type="button" aria-expanded={on} onClick={() => setOn((v) => !v)} className="min-h-11 text-base text-[var(--fg-muted)] underline underline-offset-4">
        {on ? "Hide the QR code" : "Show a QR code for this page"}
      </button>
      {on ? (
        <img src="/meet/qr.svg" alt="QR code for atishay.tech/meet" width={280} height={280} className="mx-auto mt-4 rounded-lg bg-white" />
      ) : null}
    </div>
  );
}
