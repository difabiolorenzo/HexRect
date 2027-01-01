<p align="center">
  <img src="src/assets/banniere.svg" alt="HexRect. Vingt-deux vagues, une île, un seul vainqueur." width="100%">
</p>

# HexRect

HexRect est un jeu de stratégie au tour par tour sur une île hexagonale, dans la lignée de Slay. Vous affrontez une à cinq IA pendant 22 vagues, réparties en trois phases et une finale qui modifient l'entretien et la défense (règles Blocs).

**Pour jouer :** ouvrez `index.html` dans un navigateur. Il n'y a rien à installer, et aucun serveur n'est nécessaire.

## Le jeu

**Pour débuter :** « Apprendre à jouer », sur l'écran titre, ouvre deux courtes leçons guidées sur une petite carte, avec les règles Blocs. La première montre comment déplacer une unité et prendre une case ; la seconde, comment recruter et fusionner des unités. Votre partie en cours reste intacte.

« Nouvelle partie » ouvre un écran où se font les choix de la partie. Les trois principaux :

| Choix | Options |
| --- | --- |
| Règles | **Blocs** : unités, fermes et tours, avec une caisse et un entretien par bloc de cases. Couper un bloc ennemi l'affaiblit.<br>**Conseil** : plus rapide, inspiré de *Crown and Council*. Une seule bourse paie les assauts, les villages et les forts. |
| Départ | **Bases** : un camp par ordre, le reste de l'île est libre.<br>**Répartition** : toutes les cases sont partagées au hasard. |
| Équipes | De 2 à 6, chacun pour soi. Vous jouez toujours l'ordre doré. |

Le dernier ordre en vie gagne. Sinon, un classement tranche à la fin de la vague 22. Les règles complètes sont dans le jeu (bouton « i » du menu) et dans `regles.html`.

Le jeu propose aussi :

- sur ce même écran, trois niveaux d'IA, trois tailles de carte ou une taille adaptée à l'écran, et des cartes à graine (même graine, même île) ;
- une sauvegarde automatique dans le navigateur après chaque action, et l'export ou l'import d'une partie en fichier ;
- l'annulation des actions du tour en cours ;
- des animations, à couper en partie avec le bouton « Animations : oui/non ». Le réglage « réduire les animations » du système est respecté ;
- une mise en page pour téléphone, tablette et ordinateur ;
- l'installation comme application et le jeu hors ligne, quand il est servi en HTTPS ou depuis `localhost`.

### Clavier

| Touche | Action |
| --- | --- |
| Tab, puis flèches | Entrer dans la carte, puis passer d'une case à l'autre |
| Entrée ou Espace | Toucher la case |
| 1, 2, 3 | Recrue, Ferme, Tour (Blocs) ou Assaut, Village, Fort (Conseil) |
| F | Finir la vague, ou passer les tours adverses |
| Z | Annuler la dernière action |
| Échap | Désarmer l'ordre ou lâcher l'unité |

## Développer

Le jeu est écrit en JavaScript (modules ES), HTML et CSS, **sans bibliothèque, sans dépendance npm et sans accès à un service extérieur**. Node.js 20 ou plus sert seulement aux scripts ci-dessous ; `npm install` est inutile.

```sh
npm start        # construit le jeu et le sert sur http://localhost:8080
npm run build    # régénère dist/hexrect.js, regles.html et sw.js
npm test         # lance les tests (node:test)
npm run check    # vérifie la syntaxe
npm run ci       # check, puis tests
npm run e2e      # joue une partie de test dans un Chrome sans fenêtre
npm run pack     # prépare _site/, le dossier à publier
```

Lancez `npm run build` après toute modification de `src/`. Le jeu charge `dist/hexrect.js`, et les tests échouent si un fichier généré est périmé. Ne modifiez pas à la main `dist/hexrect.js`, `regles.html` ni `sw.js`.

`npm run e2e` affiche « E2E: PASS » ou la liste des échecs. Il lui faut Chrome, Edge (Windows) ou Chromium (Linux) ; s'il ne trouve pas le navigateur, donnez son chemin dans la variable d'environnement `CHROME`. Pour suivre ce test à l'écran, lancez `npm start`, puis ouvrez http://localhost:8080/tests/e2e.html.

À chaque push et à chaque pull request, la CI lance `npm run ci`, puis `npm run e2e`.

### Arborescence

| Dossier | Contenu |
| --- | --- |
| `src/engine/` | Règles pures et état sérialisable, sans DOM |
| `src/ai/` | IA et simulations d'équilibrage |
| `src/render/` | Rendu SVG de la carte |
| `src/ui/` | Écrans, réglages, sauvegarde, clavier, sons et animations |
| `src/tutorial/` | Leçons du tutoriel : données et suivi, sans DOM |
| `src/assets/` | Icônes et bannière |
| `scripts/` | Construction, serveur local, vérifications |
| `tests/` | Tests du moteur, de l'IA, du rendu, du tutoriel et de l'interface |

## Publier

Le workflow [`pages.yml`](.github/workflows/pages.yml) vérifie le jeu, puis le publie sur GitHub Pages à chaque push sur `main`. Il faut d'abord l'activer une fois dans le dépôt GitHub : **Settings → Pages → Source → GitHub Actions**. Pour un autre hébergement statique, lancez `npm run pack` et envoyez le contenu de `_site/`.
