import { useEffect } from "react";

import { createFileRoute } from "@tanstack/react-router";

import { useAppName } from "../app-name";
import { useRootScreens } from "../root-screens";
import type { StarterScreenProps } from "../root-screens";

const STARTER_PATHS = {
  // i18n-exempt: a path
  file: "apps/web/src/routes/index.tsx",
  // i18n-exempt: a path
  directory: "apps/web/src/routes/",
};

const PlainStarter = ({ texts, appName, paths }: StarterScreenProps) => (
  <main className="mx-auto flex min-h-full max-w-2xl flex-col justify-center gap-2 p-8">
    <p className="text-sm">{texts.starterEyebrow}</p>
    <h1 className="text-3xl font-semibold">{appName}</h1>
    <p>
      {texts.starterHint({
        // Paths read left to right in any language.
        file: <code dir="ltr">{paths.file}</code>,
        directory: <code dir="ltr">{paths.directory}</code>,
      })}
    </p>
  </main>
);

/**
 * The game lives in `public/game/` (self-contained Three.js app). On the
 * browser, `/` hands control straight to it; the starter screen only shows
 * during SSR and hydration.
 */
const Home = () => {
  const appName = useAppName();
  const { screens, texts } = useRootScreens();
  const Screen = screens.Starter ?? PlainStarter;

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.location.replace("/game/index.html");
    }
  }, []);

  return <Screen texts={texts} appName={appName} paths={STARTER_PATHS} />;
};

export const Route = createFileRoute("/")({
  component: Home,
});
