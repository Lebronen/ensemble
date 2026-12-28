#!/usr/bin/env bash
# Boucle dev → main : l'agent auteur ouvre la merge request, l'agent relecteur
# l'analyse, l'auteur corrige jusqu'à approbation complète, puis on fusionne.
# Appelé par .github/workflows/boucle-revue.yml.
set -euo pipefail

TOURS_MAX="${TOURS_MAX:-5}"
AGENTS=".github/agents"
TRAVAIL="${RUNNER_TEMP:-/tmp}/revue"
mkdir -p "$TRAVAIL"

git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"

# --- Outils -------------------------------------------------------------------

# Accès en écriture à GitHub, seulement le temps d'une commande git : le jeton n'est pas gardé dans la
# configuration git (persist-credentials: false), donc le code que lancent les agents ne peut pas le lire.
git_gh() {
  local auth
  auth="$(printf 'x-access-token:%s' "$GH_TOKEN" | base64 | tr -d '\n')"
  git -c "http.https://github.com/.extraheader=AUTHORIZATION: basic $auth" "$@"
}

# Vrai si quelqu'un a poussé sur dev depuis le début de ce tour : on laisse
# alors la main au workflow suivant, déjà en file d'attente.
dev_a_bouge() {
  git_gh fetch --quiet origin dev
  [ "$(git rev-parse origin/dev)" != "$(git rev-parse HEAD)" ]
}

statut() { # état (pending|success|failure|error), description
  gh api "repos/$GITHUB_REPOSITORY/statuses/$(git rev-parse HEAD)" \
    -f state="$1" -f context="revue-claude" -f description="$2" >/dev/null
}

commenter() { # fichier ou texte
  if [ -f "$1" ]; then gh pr comment "$PR" --body-file "$1"; else gh pr comment "$PR" --body "$1"; fi
}

consignes() { # fichier de consignes d'un agent, avec les variables remplacées
  sed -e "s|{{TRAVAIL}}|$TRAVAIL|g" -e "s|{{PR}}|$PR|g" -e "s|{{TOUR}}|$tour|g" \
      -e "s|{{TOURS_MAX}}|$TOURS_MAX|g" "$1"
}

verifier() {
  lancer() {
    local sortie code
    echo "## $*"
    sortie="$("$@" 2>&1)" && code=0 || code=$?
    printf '%s\n' "$sortie" | tail -n 150
    echo "→ code de sortie : $code"
    echo
  }
  { lancer pnpm check; lancer pnpm typecheck; lancer pnpm test; lancer pnpm build; } > "$TRAVAIL/verifications.txt"
}

# --- 1. Agent auteur : ouvrir ou retrouver la merge request -------------------

git_gh fetch --quiet origin main
if [ "$(git rev-list --count origin/main..HEAD)" = "0" ]; then
  echo "dev n'a aucun commit de plus que main : rien à proposer."
  exit 0
fi

PR="$(gh pr list --base main --head dev --state open --json number --jq '.[0].number // empty')"
if [ -z "$PR" ]; then
  gh pr create --base main --head dev --title "dev → main" \
    --body "Merge request ouverte automatiquement après un push sur \`dev\`. L'agent relecteur va l'analyser ; elle sera fusionnée dès qu'il l'aura approuvée."
  PR="$(gh pr list --base main --head dev --state open --json number --jq '.[0].number')"
fi
echo "Merge request #$PR"

# --- 2 et 3. Revue, puis corrections, jusqu'à approbation ---------------------

for tour in $(seq 1 "$TOURS_MAX"); do
  echo "::group::Tour $tour / $TOURS_MAX — revue"
  statut pending "Revue en cours (tour $tour/$TOURS_MAX)"
  verifier
  git diff origin/main...HEAD > "$TRAVAIL/diff.patch"
  if [ -f "$TRAVAIL/revue.md" ]; then mv "$TRAVAIL/revue.md" "$TRAVAIL/revue-precedente.md"; fi
  rm -f "$TRAVAIL/verdict.txt"

  # Sans GH_TOKEN : les agents n'ont pas à agir sur GitHub.
  if ! env -u GH_TOKEN claude -p "$(consignes "$AGENTS/relecteur.md")" \
      --add-dir "$TRAVAIL" --max-turns 60 \
      --allowedTools "Read" "Glob" "Grep" "Write" "Bash(git diff:*)" "Bash(git log:*)" "Bash(git show:*)"; then
    statut error "L'agent relecteur a échoué"
    commenter "L'agent relecteur a échoué au tour $tour (voir les journaux du workflow)."
    exit 1
  fi
  # Le relecteur ne doit rien modifier dans le dépôt.
  git reset --quiet --hard HEAD
  git clean -fdq
  echo "::endgroup::"

  verdict="$(tr -d '[:space:]' < "$TRAVAIL/verdict.txt" 2>/dev/null || true)"
  {
    echo "### Revue automatique — tour $tour / $TOURS_MAX"
    echo
    cat "$TRAVAIL/revue.md" 2>/dev/null || echo "_L'agent relecteur n'a pas produit de rapport._"
  } > "$TRAVAIL/commentaire.md"
  commenter "$TRAVAIL/commentaire.md"

  case "$verdict" in
    APPROUVE)
      if dev_a_bouge; then
        echo "dev a reçu un nouveau commit pendant la revue : le workflow suivant reprendra."
        exit 0
      fi
      # Garde déterministe : pas de fusion si une vérification a échoué,
      # même si le relecteur a approuvé.
      if grep -Eq '^→ code de sortie : [1-9]' "$TRAVAIL/verifications.txt"; then
        statut failure "Approuvée mais une vérification échoue (tour $tour)"
        commenter "Fusion refusée : une vérification (check, typecheck, test ou build) a un code de sortie non nul, malgré l'approbation. La merge request reste ouverte."
        exit 1
      fi
      statut success "Approuvée par l'agent relecteur (tour $tour)"
      gh pr merge "$PR" --merge --match-head-commit "$(git rev-parse HEAD)"
      # Réaligner dev sur main (avance rapide jusqu'au commit de fusion).
      git_gh fetch --quiet origin main
      git_gh push origin "origin/main:refs/heads/dev"
      echo "Merge request #$PR fusionnée dans main."
      exit 0
      ;;
    CHANGEMENTS)
      statut failure "Changements demandés (tour $tour/$TOURS_MAX)"
      ;;
    *)
      statut error "Verdict illisible"
      commenter "L'agent relecteur n'a pas rendu de verdict lisible au tour $tour. La merge request reste ouverte."
      exit 1
      ;;
  esac

  if [ "$tour" -ge "$TOURS_MAX" ]; then
    commenter "Limite de $TOURS_MAX tours atteinte sans approbation complète. La merge request reste ouverte : à toi de trancher."
    exit 1
  fi

  echo "::group::Tour $tour / $TOURS_MAX — corrections"
  rm -f "$TRAVAIL/reponse.md"
  if ! env -u GH_TOKEN claude -p "$(consignes "$AGENTS/auteur.md")" \
      --add-dir "$TRAVAIL" --max-turns 80 \
      --allowedTools "Read" "Glob" "Grep" "Edit" "MultiEdit" "Write" \
        "Bash(pnpm check:*)" "Bash(pnpm format:*)" "Bash(pnpm typecheck:*)" "Bash(pnpm test:*)" "Bash(pnpm build:*)" \
        "Bash(git diff:*)" "Bash(git status:*)" "Bash(git log:*)"; then
    commenter "L'agent auteur a échoué pendant les corrections du tour $tour (voir les journaux du workflow)."
    exit 1
  fi
  echo "::endgroup::"

  if [ -f "$TRAVAIL/reponse.md" ]; then
    { echo "### Réponse de l'agent auteur — tour $tour"; echo; cat "$TRAVAIL/reponse.md"; } > "$TRAVAIL/commentaire.md"
    commenter "$TRAVAIL/commentaire.md"
  fi

  if [ -z "$(git status --porcelain)" ] && [ -f "$TRAVAIL/reponse.md" ]; then
    echo "Aucune modification, mais l'auteur conteste la revue : nouveau tour de revue."
    continue
  fi
  if [ -z "$(git status --porcelain)" ]; then
    commenter "L'agent auteur n'a rien modifié après la revue du tour $tour. La merge request reste ouverte : à toi de trancher."
    exit 1
  fi
  if dev_a_bouge; then
    echo "dev a reçu un nouveau commit pendant les corrections : abandon, le workflow suivant reprendra."
    exit 0
  fi
  git add -A
  git commit --quiet -m "Corrections demandées par la revue automatique (tour $tour)"
  git_gh push origin HEAD:dev
done
