#!/usr/bin/env bash
# Tickets → dev : l'agent développeur implémente chaque ticket « à-faire », pousse sur dev, puis la
# boucle de revue relit et fusionne dans main. Appelé par .github/workflows/tickets.yml.
set -euo pipefail

A_FAIRE="à-faire"
EN_COURS="en-cours"
EN_REVUE="en-revue"
QUESTION="question"
AGENTS=".github/agents"
TRAVAIL="${RUNNER_TEMP:-/tmp}/tickets"
REPO="$GITHUB_REPOSITORY"
mkdir -p "$TRAVAIL"

git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"

# Accès en écriture à GitHub, seulement le temps d'une commande git : le jeton n'est pas gardé dans la
# configuration git (persist-credentials: false), donc le code que lancent les agents ne peut pas le lire.
git_gh() {
  local auth
  auth="$(printf 'x-access-token:%s' "$GH_TOKEN" | base64 | tr -d '\n')"
  git -c "http.https://github.com/.extraheader=AUTHORIZATION: basic $auth" "$@"
}

# Auteurs de confiance : le dépôt est public, n'importe qui peut ouvrir un ticket ou commenter.
de_confiance() { # author_association
  case "$1" in OWNER | MEMBER | COLLABORATOR) return 0 ;; *) return 1 ;; esac
}

etiquette() { # numéro, étiquette à poser, étiquettes à retirer…
  local n="$1" ajout="$2"
  shift 2
  gh issue edit "$n" --add-label "$ajout" >/dev/null
  for e in "$@"; do gh issue edit "$n" --remove-label "$e" >/dev/null 2>&1 || true; done
}

for e in "$A_FAIRE:0E8A16:Ticket prêt : l'agent développeur va l'implémenter" \
         "$EN_COURS:FBCA04:L'agent développeur y travaille" \
         "$EN_REVUE:1D76DB:Implémenté sur dev, en cours de revue avant fusion dans main" \
         "$QUESTION:D93F0B:L'agent a besoin d'une précision : réponds puis remets « à-faire »"; do
  IFS=: read -r nom couleur description <<<"$e"
  gh label create "$nom" --color "$couleur" --description "$description" >/dev/null 2>&1 || true
done

# Prépare le texte du ticket pour l'agent : titre, description, échanges de confiance.
ecrire_ticket() { # numéro, JSON du ticket
  local n="$1" infos="$2"
  {
    echo "# Ticket #$n : $(jq -r .title <<<"$infos")"
    echo
    jq -r '.body // "(pas de description)"' <<<"$infos"
    echo
    echo "## Échanges sur le ticket (propriétaire, collaborateurs et agent)"
    gh api --paginate "repos/$REPO/issues/$n/comments" --jq '.[]
      | select(.author_association == "OWNER" or .author_association == "MEMBER"
               or .author_association == "COLLABORATOR" or .user.login == "github-actions[bot]")
      | "\n### \(.user.login), le \(.created_at)\n\n\(.body)"'
  } > "$TRAVAIL/ticket.md"
}

bloquer() { # numéro, message : on annule tout changement et on attend une réponse
  git reset --quiet --hard
  git clean -fdq
  gh issue comment "$1" --body "$2" >/dev/null
  etiquette "$1" "$QUESTION" "$EN_COURS" "$A_FAIRE"
  TICKET_EN_COURS=""
}

signaler_interruption() { # numéro : le ticket ne doit pas rester « en-cours » sans explication
  [ -n "$TICKET_EN_COURS" ] || return 0
  gh issue comment "$1" --body "Le traitement de ce ticket s'est interrompu (voir les journaux du workflow). Vérifie si un commit « (#$1) » est arrivé sur dev ; sinon, remets l'étiquette « à-faire » pour réessayer." >/dev/null || true
  etiquette "$1" "$QUESTION" "$EN_COURS" || true
}

traiter() { # numéro du ticket
  local n="$1" infos titre
  infos="$(gh api "repos/$REPO/issues/$n")"
  titre="$(jq -r .title <<<"$infos")"
  if ! de_confiance "$(jq -r .author_association <<<"$infos")"; then
    gh issue comment "$n" --body "Ticket non traité : seuls les tickets ouverts par le propriétaire ou un collaborateur du dépôt sont implémentés automatiquement." >/dev/null
    gh issue edit "$n" --remove-label "$A_FAIRE" >/dev/null 2>&1 || true
    return 0
  fi

  echo "::group::Ticket #$n — $titre"
  TICKET_EN_COURS="oui"
  etiquette "$n" "$EN_COURS" "$A_FAIRE" "$QUESTION"
  git_gh fetch --quiet origin dev
  git reset --quiet --hard origin/dev
  git clean -fdq
  ecrire_ticket "$n" "$infos"
  rm -f "$TRAVAIL/resume.md" "$TRAVAIL/question.md"

  # Sans GH_TOKEN : l'agent n'a pas à agir sur GitHub.
  if ! env -u GH_TOKEN claude -p "$(sed -e "s|{{TRAVAIL}}|$TRAVAIL|g" -e "s|{{TICKET}}|$n|g" "$AGENTS/developpeur.md")" \
      --add-dir "$TRAVAIL" --max-turns 200 \
      --allowedTools "Read" "Glob" "Grep" "Edit" "MultiEdit" "Write" \
        "Bash(pnpm check:*)" "Bash(pnpm format:*)" "Bash(pnpm typecheck:*)" "Bash(pnpm test:*)" \
        "Bash(pnpm build:*)" "Bash(ls:*)" \
        "Bash(git diff:*)" "Bash(git status:*)" "Bash(git log:*)" "Bash(git show:*)"; then
    bloquer "$n" "L'agent développeur a échoué sur ce ticket (voir les journaux du workflow « Tickets → dev »). Aucun changement n'a été poussé ; remets l'étiquette « à-faire » pour réessayer."
    echo "::endgroup::"
    return 0
  fi

  # L'agent ne touche jamais aux workflows et consignes.
  git checkout --quiet -- .github 2>/dev/null || true
  git clean -fdq .github

  if [ -f "$TRAVAIL/question.md" ]; then
    bloquer "$n" "$(printf '### Question de l'\''agent développeur\n\n%s\n\n_Réponds en commentaire, puis remets l'\''étiquette « à-faire »._' "$(cat "$TRAVAIL/question.md")")"
    echo "::endgroup::"
    return 0
  fi
  if [ -z "$(git status --porcelain)" ]; then
    bloquer "$n" "L'agent développeur n'a rien modifié pour ce ticket. Précise ce qui est attendu en commentaire, puis remets l'étiquette « à-faire »."
    echo "::endgroup::"
    return 0
  fi

  [ -f "$TRAVAIL/resume.md" ] || echo "(pas de résumé)" > "$TRAVAIL/resume.md"
  git add -A
  git commit --quiet -F - <<MSG
$titre (#$n)

$(cat "$TRAVAIL/resume.md")

Closes #$n
MSG
  if ! git_gh push --quiet origin HEAD:dev; then
    # Quelqu'un a poussé sur dev entre-temps : on se replace par-dessus.
    if ! git_gh pull --quiet --rebase origin dev || ! git_gh push --quiet origin HEAD:dev; then
      git rebase --abort 2>/dev/null || true
      bloquer "$n" "Le travail de l'agent entre en conflit avec des modifications poussées sur dev pendant ce temps. Rien n'a été poussé ; remets l'étiquette « à-faire » pour qu'il reparte de la dernière version."
      echo "::endgroup::"
      return 0
    fi
  fi
  gh issue comment "$n" --body "$(printf 'Implémenté sur `dev` (%s). La merge request `dev → main` va être relue puis fusionnée ; ce ticket se fermera tout seul à la fusion.\n\n### Résumé de l'\''agent développeur\n\n%s' "$(git rev-parse --short HEAD)" "$(cat "$TRAVAIL/resume.md")")" >/dev/null
  etiquette "$n" "$EN_REVUE" "$EN_COURS"
  TICKET_EN_COURS=""
  echo "::endgroup::"
}

mapfile -t tickets < <(gh issue list --label "$A_FAIRE" --state open --limit 50 --json number,createdAt \
  --jq 'sort_by(.createdAt) | .[].number')
echo "Tickets à traiter : ${tickets[*]:-aucun}"
# Un sous-shell par ticket : une erreur sur l'un n'empêche ni les suivants ni la revue.
echec=0
for n in "${tickets[@]}"; do
  set +e
  (
    set -e
    TICKET_EN_COURS=""
    trap 'signaler_interruption "$n"' EXIT
    traiter "$n"
  )
  code=$?
  set -e
  if [ "$code" -ne 0 ]; then echec=1; fi
done

# Toujours : cette exécution a pu prendre la place d'une revue en attente dans la file.
git_gh fetch --quiet origin dev
git reset --quiet --hard origin/dev
git clean -fdq
bash .github/scripts/boucle-revue.sh
exit "$echec"
