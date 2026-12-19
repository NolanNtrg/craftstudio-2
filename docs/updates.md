# Mises à jour macOS de CraftStudio

Le paquet de distribution contient [Sparkle CLI](https://sparkle-project.org/documentation/sparkle-cli/) 2.11.0 dans `Contents/Helpers/sparkle.app`, hors ASAR. La compilation nécessite Xcode, Git, Node 24 et pnpm. La commande `pnpm run mac` reste indépendante de Sparkle.

## Tester sur Mac

Exécuter `pnpm install --frozen-lockfile`, puis `pnpm run mac:check-updates` dans une session graphique. Le test utilise une clé Ed25519 éphémère, un identifiant distinct et un serveur temporaire sur la boucle locale. Il vérifie le refus d’une archive modifiée, installe deux versions successives et vérifie chaque changement de processus et de version. Les paquets locaux ne reproduisent pas la quarantaine d’un téléchargement par navigateur.

## Tester le bouton de mise à jour

La [deuxième préversion](https://github.com/NolanNtrg/craftstudio-2/releases/tag/sparkle-test-2) contient les versions 0.0.4 et 0.0.5 pour Apple Silicon. Ouvrir la 0.0.4 depuis Applications, puis vérifier que le point rouge apparaît en bas de la barre latérale. Survoler le bouton pour lire la version proposée et sa date. Cliquer pour installer la 0.0.5 et redémarrer. Le numéro doit changer et le point disparaître.

Pour reconstruire les fichiers, utiliser les commandes ci-dessous sur le tag `sparkle-test-2`. Le résultat se trouve dans `release/preview2`. Le flux `step4-arm64.xml` sert au passage de la première préversion à la 0.0.4. Le flux par défaut de la 0.0.4 propose la 0.0.5.

```bash
pnpm run build
pnpm run sparkle:build
SPARKLE_TEST_KEY=/chemin/hors-du-depot/test.pem node scripts/preview-updates.mjs
```

## Préversion publique de la #17

La [préversion de test](https://github.com/NolanNtrg/craftstudio-2/releases/tag/sparkle-test-1) cible les Mac Apple Silicon sous macOS 13 ou ultérieur. Elle contient trois versions de la même interface et utilise une clé dédiée. Pour reconstruire ces fichiers, revenir au tag `sparkle-test-1` et lancer `pnpm run build`, `pnpm run sparkle:build` puis `SPARKLE_TEST_KEY=/chemin/hors-du-depot/test.pem node scripts/preview-updates.mjs`. Le résultat se trouve dans `release/preview`.

Sur un autre Mac sans session GitHub, télécharger le ZIP 0.0.1 depuis le navigateur, le décompresser, puis déplacer CraftStudio.app dans un dossier Applications accessible en écriture. Éviter de remplacer une installation existante. Ouvrir l’application. La signature ad hoc ne vaut pas notarisation Apple. Si macOS bloque le lancement, consigner le message et arrêter le test sans modifier Gatekeeper ni la quarantaine.

Le bouton viendra avec les issues #18 à #20. Pour les essais manuels, adapter le chemin puis lancer chaque commande séparément et attendre chaque relance.

```bash
app="$HOME/Applications/CraftStudio.app"
cli="$app/Contents/Helpers/sparkle.app/Contents/MacOS/sparkle"
step="https://github.com/NolanNtrg/craftstudio-2/releases/download/sparkle-test-1/step2-arm64.xml"
"$cli" --probe --feed-url "$step" --user-agent-name CraftStudio "$app"
"$cli" --check-immediately --feed-url "$step" --user-agent-name CraftStudio "$app"
"$cli" --check-immediately --user-agent-name CraftStudio "$app"
"$cli" --probe --user-agent-name CraftStudio "$app"
```

La sonde renvoie 0 si une mise à jour existe et 4 si la version est à jour. Le CLI de cette préversion initiale ne fournit ni version ni date. Les options `--probe` et `--check-immediately` sont incompatibles. Le code 1 signale une erreur générale, 3 une interaction requise et 8 un refus de remplacement. Après chaque mise à jour, vérifier la version dans le Finder, quitter et rouvrir depuis le Dock. Noter la version de macOS, les permissions et toute alerte dans la #17.

## Détection intégrée depuis la #18

Chaque création de fenêtre dans un paquet équipé de Sparkle déclenche une sonde asynchrone. Les vérifications simultanées partagent le même résultat. En développement et dans les paquets locaux sans Sparkle, la détection reste désactivée.

La compilation applique `scripts/sparkle-probe.patch` au CLI 2.11.0. Sparkle filtre les contraintes macOS et les canaux. Le délégué sélectionne la plus récente version stable au format `X.Y.Z` pour laquelle le nom de l’archive correspond à `CraftStudio-X.Y.Z-ARCH.zip` et à l’architecture du flux. La sonde écrit la version et la date de cette entrée sur sa sortie standard en JSON. Le processus principal convertit la date en ISO 8601. Aucune seconde lecture du flux n’est nécessaire.

Le rendu peut appeler `window.updates?.subscribe(listener)` pour recevoir l’état initial puis ses changements. La fonction renvoyée annule l’abonnement. `window.updates?.check()` permet de réessayer après une erreur, notamment si la sonde dépasse 15 secondes.

## Publier une version stable

1. Créer une seule fois une clé Ed25519 au format PEM hors du dépôt. La sauvegarder dans un coffre sécurisé. Réutiliser la même clé à chaque publication. Sa perte peut imposer une réinstallation manuelle.
2. Mettre à jour la version stable `X.Y.Z` dans `package.json`, valider les changements et publier le tag Git correspondant `vX.Y.Z`. Ne jamais réutiliser un numéro de version.
3. Définir `SPARKLE_KEY` avec le chemin du fichier privé et lancer `pnpm run mac:release` sur chaque architecture distribuée. Le script signe le paquet ad hoc, vérifie sa signature et signe le ZIP avec Ed25519. Seule la clé publique est embarquée. La date du flux correspond à la génération des fichiers en UTC. Générer les fichiers juste avant la publication.
4. Créer un brouillon GitHub Releases pour le tag. Joindre uniquement les ZIP et les flux `appcast-ARCH.xml` produits dans `release/updates`. Vérifier les noms et la présence de toutes les architectures prises en charge avant de publier le brouillon en dernière version stable. Le flux embarqué utilise `releases/latest/download/appcast-ARCH.xml`.
5. Tester le téléchargement HTTPS sans compte et la sonde depuis la version précédente.

Exemple pour la première création de clé avec Node.js, sans écrasement d’une clé existante.

```bash
export SPARKLE_KEY="$HOME/.config/CraftStudio/stable.pem"
mkdir -p "$(dirname "$SPARKLE_KEY")"
node -e "require('node:fs').writeFileSync(process.env.SPARKLE_KEY,require('node:crypto').generateKeyPairSync('ed25519').privateKey.export({format:'pem',type:'pkcs8'}),{mode:0o600,flag:'wx'})"
```
