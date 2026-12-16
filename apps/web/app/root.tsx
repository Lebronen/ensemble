import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useRouteError,
} from "react-router";
import "./app.css";

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* Icône vide en attendant un logo : évite que le navigateur demande /favicon.ico. */}
        <link rel="icon" href="data:," />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
    </QueryClientProvider>
  );
}

export function ErrorBoundary() {
  const error = useRouteError();
  const message =
    isRouteErrorResponse(error) && error.status === 404
      ? "Page introuvable"
      : "Une erreur est survenue";
  // En développement uniquement, on affiche le détail (ex. variable d'environnement manquante).
  const detail =
    import.meta.env.DEV && error instanceof Error ? error.message : null;
  return (
    <div className="p-6">
      <h1 className="text-2xl font-semibold">{message}</h1>
      {detail && (
        <pre className="mt-4 whitespace-pre-wrap text-sm text-muted">
          {detail}
        </pre>
      )}
    </div>
  );
}
