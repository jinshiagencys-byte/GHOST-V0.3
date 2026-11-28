# HANDOFF — reprise du chantier WhatsApp Web

Tu reprends le développement de GHOST-V0.3. Lis ce document en entier avant d'agir, puis suis les skills indiqués dans l'ordre.

## 1. Mission

Ajouter à GHOST un canal WhatsApp **non officiel** (`whatsapp-web`, Baileys, QR / appareil lié) **à côté** du canal officiel WhatsApp Cloud API (`whatsapp`, inchangé). Le canal non officiel passe par un **sidecar Node persistant** et réutilise l'agent, les threads SQL, la mémoire et les outils de GHOST.

Le travail suit le workflow Matt Pocock : spec → tickets → implémentation ticket par ticket → code review.

## 2. Où est le code

- App : `/home/bill/Stockage/Project/GHOST-V0.3/ghost`
- Dépôt Git de l'app : `/home/bill/Stockage/Project/GHOST-V0.3/ghost/.git` (branche `main`)
- Attention : il existe aussi un `.git` parent dans `/home/bill/Stockage/Project`. **Toujours lancer les commandes git depuis `ghost/`**, jamais depuis `Project/`.
- GitHub : `https://github.com/jinshiagencys-byte/GHOST-V0.3` — dernier commit poussé : `5669f1c`.
- Le token GitHub utilisé pour le push a été exposé dans le chat : il doit être révoqué. Ne le réutilise pas et ne l'écris dans aucun fichier.

## 3. Documents à lire d'abord

1. `GLOSSARY.md` — vocabulaire du canal.
2. `docs/adr/0001-whatsapp-web-baileys-sidecar.md` — décision d'architecture.
3. `docs/specs/whatsapp-web.md` — spec complète (problème, solution, 32 user stories, décisions, seams de test, hors-scope).
4. `.scratch/whatsapp-web/issues/` — 9 tickets verticaux (01 → 09).

## 4. Skills à charger, dans cet ordre

Le skill principal pour prendre la relève est **`implement`** (`.agents/skills/implement/SKILL.md`). Il impose de récupérer le ticket, d'annoncer son titre, d'utiliser TDD aux seams convenus, de lancer typecheck/tests, puis `code-review`.

Ensuite :

1. `.agents/skills/implement/SKILL.md` — point d'entrée pour chaque ticket.
2. `.agents/skills/tdd/SKILL.md` — boucle rouge → vert, un test à la fois, aux seams validés.
3. `.agents/skills/code-review/SKILL.md` — après chaque ticket.
4. `.agents/skills/codebase-design/SKILL.md` — seulement si l'interface adapter/sidecar doit être repensée.

Skills spécifiques au repo (à consulter selon la zone touchée) :

- `.agents/skills/adding-a-feature/SKILL.md` — checklist UI / action / instructions / app-state.
- `.agents/skills/actions/SKILL.md` — créer ou modifier une action.
- `.agents/skills/storing-data/SKILL.md` — schéma SQL, migrations, Drizzle.
- `.agents/skills/frontend-design/SKILL.md` et `app-quality-bar` — UI et revue visuelle.
- `.agents/skills/client-side-routing/SKILL.md` — routes React Router.
- `.agents/skills/agent-native-docs/SKILL.md` — docs locales uniquement, pas de recherche web.
- `.agents/skills/security/SKILL.md` et `secrets` — si tu touches aux credentials.

Ne relance pas `grilling`, `to-spec` ou `to-tickets` : la spec et les tickets existent déjà. Si une décision manque, pose la question à l'utilisateur au lieu de réécrire la spec.

## 5. Architecture en place

Deux canaux WhatsApp coexistent :

- `whatsapp` : adaptateur Cloud API intégré, ne pas modifier.
- `whatsapp-web` : nouveau canal non officiel.

Flux :

1. Le **sidecar** possède la session Baileys et les credentials sur disque (0700/0600).
2. Le sidecar normalise les messages et les envoie au webhook GHOST `/_agent-native/integrations/whatsapp-web/webhook` avec un token interne.
3. L'adaptateur `whatsapp-web` (à venir au ticket 03) parse, applique la politique d'accès, route vers un thread, lance l'agent, puis appelle l'API de contrôle du sidecar pour envoyer/éditer/réagir.
4. Le sidecar est un process Node persistant ; Netlify serverless ne peut pas l'héberger.

État des tickets :

- **01 — terminé.** Sidecar QR : `POST /link/start`, `GET /link/:id`, `POST /link/:id/cancel`, `GET /status`, `POST /account/logout`, `GET /health`. Session Baileys, reconnexion avec backoff, restauration au démarrage, durcissement du dossier auth. 17 tests verts, typecheck OK.
- **02 — implémenté, presque terminé.** Table `whatsapp_web_accounts`, migration, 5 actions, page `/settings/whatsapp-web`, entrée dans Settings, manifest, navigation. Vérifié : `pnpm typecheck`, `pnpm test` (17/17), `pnpm agent-native:doctor` clean, `pnpm build` produit les artefacts, QR réel obtenu via le sidecar. **Reste** : test d'écriture en base via un faux sidecar `connected` (le fichier `/tmp/ghost-fake-sidecar.mjs` a été créé mais jamais lancé) et vérification visuelle de la page.
- **03 → 09 — à faire.** Voir les tickets.

## 6. Fichiers clés

Sidecar :

- `sidecar/whatsapp-web/src/app.ts` — routes HTTP, provisioning, statut, logout.
- `sidecar/whatsapp-web/src/session.ts` — session Baileys, reconnexion, identité.
- `sidecar/whatsapp-web/src/config.ts` — configuration env.
- `sidecar/whatsapp-web/src/main.ts` — serveur HTTP.
- `sidecar/whatsapp-web/src/*.test.ts` — tests (fake session, fake socket).

GHOST :

- `server/db/schema.ts`, `server/db/index.ts`, `server/plugins/db.ts` — table et migration.
- `server/lib/whatsapp-web-sidecar.ts` — client HTTP du sidecar.
- `server/lib/whatsapp-web-accounts.ts` — upsert / lecture / suppression du compte.
- `server/lib/whatsapp-web-schemas.ts` — schémas Zod partagés.
- `actions/start-whatsapp-web-link.ts`
- `actions/get-whatsapp-web-link.ts`
- `actions/cancel-whatsapp-web-link.ts`
- `actions/get-whatsapp-web-account.ts`
- `actions/disconnect-whatsapp-web.ts`
- `app/routes/settings.whatsapp-web.tsx` — page de liaison.
- `app/routes/settings.tsx` — onglet Settings.
- `app.manifest.ts`, `app/hooks/use-navigation-state.ts` — écran et navigation.
- `AGENTS.md` — section « WhatsApp Web channel ».
- `.generated/` est ignoré par git et régénéré par `pnpm typecheck` / `pnpm dev`.

## 7. Commandes utiles

Depuis `GHOST-V0.3/ghost` :

```bash
pnpm typecheck
pnpm test
pnpm agent-native:doctor
pnpm --dir sidecar/whatsapp-web test
pnpm --dir sidecar/whatsapp-web typecheck
pnpm build            # long : peut dépasser 5 min, utiliser un timeout élevé
```

Lancer le sidecar en local :

```bash
WHATSAPP_WEB_TOKEN=dev-token \
WHATSAPP_WEB_AUTH_DIR=/tmp/ghost-wa-auth \
WHATSAPP_WEB_PORT=8788 \
pnpm --dir sidecar/whatsapp-web start
```

Configurer GHOST (`.env` local, ne pas commit) :

```bash
WHATSAPP_WEB_SIDECAR_URL=http://127.0.0.1:8788
WHATSAPP_WEB_INTERNAL_TOKEN=dev-token
```

Tester les actions :

```bash
pnpm action get-whatsapp-web-account
pnpm action start-whatsapp-web-link
pnpm action get-whatsapp-web-link --attemptId <id>
pnpm action cancel-whatsapp-web-link --attemptId <id>
pnpm action disconnect-whatsapp-web
```

## 8. Seams de test déjà validés

1. **Adaptateur + webhook** (principal) : injecter un `IncomingMessage` normalisé avec un faux client sidecar et un faux run d'agent ; vérifier routage de thread, politique d'accès, déclencheurs, placeholder/typing/réaction, éditions, livraison finale, erreurs.
2. **API de contrôle du sidecar** : faux socket Baileys ; vérifier send/edit/react/typing/media et le rejet du token.
3. **Normalisation** : fonction pure sur des formes Baileys (DM, groupe, mention, quote, self-chat, echo from-me, média non supporté).

Ne teste pas les internes ; teste le comportement observable à ces seams.

## 9. Pièges et conventions

- Le dépôt parent `Project/.git` existe : reste dans `ghost/` pour git.
- `.env`, `data/`, `node_modules/`, `build/`, `.output/`, `.generated/`, `.agent-native/` ne sont pas versionnés.
- `server/lib/whatsapp-web-sidecar.ts` lit `process.env` avec un marqueur `// guard:allow-env-credential` : ce sont des variables de déploiement, pas des credentials utilisateur. Ne les remplace pas par `resolveCredential`.
- `whatsapp_web_accounts` est dans `doctor.dbToolScopingDenylist` : une seule connexion pour le déploiement, les outils SQL bruts ne doivent pas exposer le JID.
- Les actions de liaison ont `agentTool: false` : elles sont UI-only car un humain doit scanner le QR. `get-whatsapp-web-account` reste lisible par l'agent.
- Le logout du sidecar ne supprime pas encore les fichiers auth : c'est le ticket 08.
- Pas de commentaires dans le code sauf nécessité ; suivre le style existant.
- `rg` n'est pas installé dans cet environnement ; utiliser l'outil de recherche ou `grep -R`.
- Toujours lancer `pnpm typecheck`, les tests et `doctor` avant de déclarer un ticket terminé.
- Ne commit et ne push que si l'utilisateur le demande explicitement.

## 10. Reprise recommandée

1. Lire `docs/specs/whatsapp-web.md` et le ticket 02.
2. Terminer la vérification du ticket 02 :
   - lancer `/tmp/ghost-fake-sidecar.mjs` sur `127.0.0.1:18790` ;
   - appeler `get-whatsapp-web-link` avec un `attemptId` de test et vérifier que `whatsapp_web_accounts` contient le JID ;
   - vérifier la page `/settings/whatsapp-web` dans le navigateur (QR, états, cancel, disconnect).
3. Passer au ticket **03 — adaptateur `whatsapp-web` + DM texte** : enregistrer l'adaptateur via `adapterOverrides`, webhook avec token interne, normalisation, déduplication, run agent, envoi final via le sidecar, anti-echo.
4. Enchaîner 04 → 09 dans l'ordre des dépendances indiquées dans les tickets.

## 11. Accès au framework agent-native

Ce n'est **pas nécessaire** pour reprendre les tickets 03 → 09. La version installée `@agent-native/core@0.233.0` contient déjà les sources et les types :

- `node_modules/@agent-native/core/src` — source TypeScript du framework ;
- `node_modules/@agent-native/core/dist` — build et fichiers `.d.ts` ;
- `pnpm action docs-search` — docs locales.

Utilise ces ressources en priorité. Si un comportement interne reste opaque (webhook, `startRunProgress`, `adapterOverrides`, streaming), tu peux cloner le dépôt public `https://github.com/BuilderIO/agent-native` **en dehors du repo GHOST**, aligné sur la version 0.233.0, en lecture seule. Ne modifie pas le framework, ne le vendorise pas dans GHOST, et ne fais pas de recherche web pour la documentation générale : le clone sert uniquement de référence de code.

Si l'agent n'a pas accès au système de fichiers local (agent en ligne), il peut cloner ce dépôt public ; sinon, `node_modules/@agent-native/core/src` suffit dans la grande majorité des cas.
