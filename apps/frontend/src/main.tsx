import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";

import { routes } from "./routes";
import { FiguresProvider } from "./shared/providers/FiguresProvider";
import "./styles/globals.css";

const router = createBrowserRouter(routes);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <FiguresProvider>
      <RouterProvider router={router} />
    </FiguresProvider>
  </StrictMode>
);
