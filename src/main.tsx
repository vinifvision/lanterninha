import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { App } from "./App";
import { queryClient } from "./lib/query";
import { cloud } from "./lib/cloud";
import { setupNative } from "./native";
import { setupHistory } from "./history";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/instrument-serif/400-italic.css";
import "./styles/tokens.css";
import "./components/ui/ui.css";
import "./styles/app.css";
import './styles/v2-avaliar.css';
import './styles/v2-voce.css';
import './styles/v2-inicio.css';
import './styles/v2-descobrir.css';
import './styles/v2-boasvindas.css';
import './styles/v2-novidades.css';
import './styles/v2-pessoa.css';
import './styles/v2-amigo.css';
import './styles/v2-ano.css';
import './styles/v2-ouro.css';
import './styles/desktop.css'; // por último: no computador, ele tem a palavra final

cloud.init();
setupNative();
setupHistory();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
