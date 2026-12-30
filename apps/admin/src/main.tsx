import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { App } from "./App";
import { AdminLanguageProvider } from "./context/LanguageContext";
import { AdminErrorBoundary } from "./components/AdminErrorBoundary";
import "./fonts.css";
import "./styles.css";
import "./reference.css";
import "./admin-theme.css";
import "./design-system.css";

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <AdminLanguageProvider>
      <AdminErrorBoundary>
        <App />
      </AdminErrorBoundary>
    </AdminLanguageProvider>
  </BrowserRouter>
);
