import path from "node:path";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// React Compiler stays on (it was `reactCompiler: true` under Next) — same
// babel plugin, applied through the Vite react plugin instead.
export default defineConfig({
  plugins: [
    react({
      babel: { plugins: [["babel-plugin-react-compiler", {}]] },
    }),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      // WebGazer imports MediaPipe's FaceMesh as a module; the page loads it as a script instead.
      "@mediapipe/face_mesh": path.resolve(__dirname, "src/shared/lib/gaze/mediapipe-shim.ts"),
    },
    // @calm/react is linked from packages/calm-react and lists these as peers: they resolve
    // from this app, so there is one React, and a build that installs only this app works.
    dedupe: [
      "katex",
      "react",
      "react-dom",
      "react-markdown",
      "rehype-katex",
      "remark-breaks",
      "remark-gfm",
      "remark-math",
      "tailwind-merge",
    ],
  },
  server: { port: 3000 },
  preview: { port: 3000 },
});
