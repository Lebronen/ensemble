import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ mode }) => {
  // Rend les variables de apps/web/.env lisibles par le code serveur (process.env).
  // Elles ne sont pas envoyées au navigateur : seules les variables VITE_* le seraient.
  for (const [key, value] of Object.entries(loadEnv(mode, process.cwd(), ""))) {
    process.env[key] ??= value;
  }

  return {
    plugins: [tailwindcss(), reactRouter(), tsconfigPaths()],
    // Le paquet partagé est livré en TypeScript : Vite doit le compiler aussi côté serveur.
    ssr: { noExternal: [/^@app\/shared/] },
  };
});
