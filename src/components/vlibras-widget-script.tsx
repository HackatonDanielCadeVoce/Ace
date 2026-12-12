"use client";

import { useEffect } from "react";

const widgetScriptUrl = "https://vlibras.gov.br/app/vlibras-plugin.js";

export function VlibrasWidgetScript() {
  useEffect(() => {
    if (document.querySelector("script[data-vlibras-widget]")) {
      return;
    }

    const script = document.createElement("script");
    script.dataset.vlibrasWidget = "true";
    script.src = widgetScriptUrl;
    script.async = true;
    script.onerror = () => {
      console.error("Não foi possível carregar o VLibras Widget.");
    };

    document.body.appendChild(script);
  }, []);

  return null;
}
