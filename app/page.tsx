"use client";

import dynamic from "next/dynamic";

const Experience = dynamic(() => import("@/components/Experience"), {
  ssr: false,
  loading: () => (
    <div className="loader">
      <div className="name serif">Aiman Uddin Siam</div>
      <div className="phrase">Warming up the engine…</div>
    </div>
  ),
});

export default function Home() {
  return <Experience />;
}
