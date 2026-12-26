"use client";

import dynamic from "next/dynamic";

const SceneCreative = dynamic(() => import("./scene-creative"), {
  ssr: false,
  loading: () => null,
});

export default function SceneCreativeClient() {
  return (
    <div style={{ width: "100%", height: "100%" }}>
      <SceneCreative />
    </div>
  );
}
