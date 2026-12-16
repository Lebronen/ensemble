import { type MetaFunction, useSearchParams } from "react-router";
import { Alert } from "~/components/form";

export const meta: MetaFunction = () => [{ title: "Accueil" }];

export default function Home() {
  const [searchParams] = useSearchParams();
  return (
    <>
      {searchParams.get("info") === "compte-supprime" && (
        <Alert tone="success">
          Votre compte et toutes vos données ont été supprimés.
        </Alert>
      )}
      <h1 className="text-3xl font-semibold">Trouvez avec qui jouer !</h1>
    </>
  );
}
