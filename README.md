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
Le workflow lance trois tâches en parallèle. Chacune installe les dépendances avec `pnpm install --frozen-lockfile`.

- **Qualité** vérifie le formatage avec `pnpm run format:check`, puis lance `pnpm run lint`.
- **Tests** exécute `pnpm test`.
- **Compilation** lance `pnpm run build`.

La compilation inclut le processus principal Electron. La création du paquet macOS reste locale.

## Convertir Audio

Dans l’application Mac, collez le lien HTTPS d’une vidéo YouTube accessible sans connexion dont vous êtes autorisé à télécharger la piste. Cliquez sur **Vérifier**, puis sur **Télécharger en MP3…** pour choisir le fichier. Les liens courts et Shorts sont acceptés. Une playlist ou un minutage associé au lien est ignoré. Le transfert continue pendant la navigation entre outils.

Pour le développement Electron sur Mac, lancez `pnpm run audio:tools` avant la première utilisation et après chaque changement de version des outils. La commande `pnpm run mac` le fait automatiquement. La première compilation nécessite une connexion et les outils en ligne de commande Xcode. Le cache se trouve dans `node_modules/.cache`. Le paquet embarque les exécutables dans `Contents/Resources/audio-bin`, hors ASAR. Aucune installation supplémentaire n’est nécessaire sur le Mac de destination.

- [yt-dlp 2026.12.12](https://github.com/yt-dlp/yt-dlp/releases/tag/2026.12.12) (exécutable macOS sous GPLv3+) récupère les métadonnées et une piste Opus ou AAC. [Deno 2.9.9](https://github.com/denoland/deno/releases/tag/v2.9.9) (MIT) fournit le moteur JavaScript.
- [FFmpeg et FFprobe 9.1](https://ffmpeg.org/releases/ffmpeg-9.1.tar.xz) (LGPL 2.1+) sont compilés sans réseau avec [LAME 4.1](https://downloads.sourceforge.net/project/lame/lame/4.1/lame-4.1.tar.gz) (LGPL) pour encoder le MP3 en qualité variable `-q:a 2`.
- Pour mettre à jour les outils, modifier les versions et empreintes SHA-256 dans `scripts/audio-tools.mjs` et `scripts/build-audio.sh`, puis refaire le paquet. Avant diffusion, joindre les notices et les sources correspondantes aux exécutables distribués.
