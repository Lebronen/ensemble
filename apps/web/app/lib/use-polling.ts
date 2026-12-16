import { useEffect } from "react";
import { useNavigation, useRevalidator } from "react-router";

/**
 * Recharge les données de la page à intervalle régulier, seulement quand l'onglet est visible
 * et que rien d'autre n'est en cours. Sert à recevoir les nouveaux messages.
 */
export function usePolling(intervalMs: number) {
  const revalidator = useRevalidator();
  const navigation = useNavigation();

  useEffect(() => {
    const tick = () => {
      if (
        document.visibilityState === "visible" &&
        revalidator.state === "idle" &&
        navigation.state === "idle"
      ) {
        void revalidator.revalidate();
      }
    };
    const timer = setInterval(tick, intervalMs);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [intervalMs, revalidator, navigation.state]);
}
