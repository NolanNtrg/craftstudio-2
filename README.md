<img src="assets/icon.svg" width="64" height="64" alt="">

# CraftStudio

CraftStudio est une application de création artistique conçue exclusivement pour macOS. Son interface doit reprendre les conventions visuelles et les interactions familières du Mac, des barres d’outils aux raccourcis clavier.

## Fonctionnalités prévues

- **Vectorisation** — convertir des images PNG et JPEG en images vectorielles.
- **Audio** — télécharger la piste audio d’une vidéo à partir d’un lien YouTube.
- **Retouche simple** — dessiner et gommer directement sur des images PNG et JPEG.

La prise en charge de l’impression viendra dans un second temps.

## Ouverture et navigation prévues

Au premier lancement, CraftStudio ouvrira directement **Vectoriser** avec sa zone d’import, sans écran d’accueil. Aux lancements suivants, l’application retrouvera le dernier outil utilisé. La barre latérale rétractable à gauche permettra de changer d’outil et le volet de droite affichera l’espace de travail.

Déposer un PNG ou un JPEG sur l’icône du Dock ouvrira l’image dans le dernier outil utilisé s’il accepte ce format. Sinon, elle s’ouvrira dans **Vectoriser**.

## Développement sur macOS

Avec Node.js 24 et pnpm 12.29.0, exécutez `pnpm install --frozen-lockfile`, puis `pnpm run dev` pour ouvrir Electron avec Vite.
Les modifications React sont actualisées à chaud. Relancez la commande après une modification du processus principal.
Pour le navigateur seul, utilisez `pnpm run dev:web`.

## Tests

Exécutez `pnpm test` pour lancer les tests une fois ou `pnpm run test:watch` pour les relancer à chaque modification.
Placez les fichiers `*.test.ts` ou `*.test.tsx` à côté du code testé. Vitest utilise jsdom par défaut et React Testing Library pour les composants.

## Formatage et analyse du code

- `pnpm run format:check` vérifie le formatage avec Oxfmt. `pnpm run format` applique les changements.
- `pnpm run lint` analyse le code avec Oxlint. `pnpm run lint:fix` applique les corrections automatiques disponibles.

## Application locale

Exécutez `pnpm run mac` pour créer CraftStudio.app dans `release/` pour l’architecture du Mac utilisé.
Pour les paquets de distribution, consulter le [guide des mises à jour macOS](docs/updates.md). Sans signature Developer ID ni notarisation Apple, macOS peut bloquer le lancement.

## Intégration continue

GitHub Actions vérifie chaque pull request et chaque push sur `main` sous Ubuntu avec Node.js 24.
Après `pnpm install --frozen-lockfile`, le workflow lance `pnpm run format:check`, `pnpm run lint`, `pnpm test` et `pnpm run build`.
La compilation inclut le processus principal Electron. La création du paquet macOS reste locale.
