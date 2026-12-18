<img src="assets/icon.svg" width="64" height="64" alt="">

# craftstudio-2

Created in [T3 Code](https://t3.codes).

## Développement sur macOS

Avec Node.js 24 et npm, exécutez `npm ci`, puis `npm run dev` pour ouvrir Electron avec Vite.
Les modifications React sont actualisées à chaud. Relancez la commande après une modification du processus principal.
Pour le navigateur seul, utilisez `npm run dev:web`.

## Tests

Exécutez `npm test` pour lancer les tests une fois ou `npm run test:watch` pour les relancer à chaque modification.
Placez les fichiers `*.test.ts` ou `*.test.tsx` à côté du code testé. Vitest utilise jsdom par défaut et React Testing Library pour les composants.

## Formatage et analyse du code

- `npm run format:check` vérifie le formatage avec Oxfmt. `npm run format` applique les changements.
- `npm run lint` analyse le code avec Oxlint. `npm run lint:fix` applique les corrections automatiques disponibles.

## Application locale

Exécutez `npm run mac` pour créer CraftStudio 2.app dans `release/` pour l’architecture du Mac utilisé.
La distribution publique nécessite une signature Developer ID et une notarisation Apple.

## Intégration continue

GitHub Actions vérifie chaque pull request et chaque push sur `main` sous Ubuntu avec Node.js 24.
Après `npm ci`, le workflow lance `npm run format:check`, `npm run lint`, `npm test` et `npm run build`.
La compilation inclut le processus principal Electron. La création du paquet macOS reste locale.
