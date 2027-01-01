# PayeCheck web — Design system

La version iPhone reprend **le même design system que l'appli Android** (dépôt privé, `DESIGN_SYSTEM.md` et `Theme.kt`). Pas de deuxième système : toute règle nouvelle est d'abord ajoutée côté Android, puis recopiée ici.

## Couleurs (style.css, `:root` et `:root.dark`)
- 60 % fond `--bg`, 30 % cartes `--card` / `--card2`, 10 % orange de marque `--accent` (actions principales, onglet actif).
- Textes secondaires gris bleutés `--muted`, `--faint`. Mode sombre adouci (#0F1B2D), jamais de noir pur.
- États : vert `--green` (acquis, repos complet), orange `--warn` (attention), rouge `--red` (infraction), turquoise `--turq` (fériés).

## Typographie
- Police Outfit (comme Android). Texte courant en Regular, gras réservé aux titres et aux chiffres clés.
- Chiffres en `tabular-nums`, alignés à droite dans les listes.

## Composants (réutiliser, ne pas recréer)
- `.card`, `.rows` / `.rowi`, `.tiles` / `.tile`, `.band` (vert, orange, gris, turquoise), `.seg` (onglets), `.choice` (choix), `.btn.primary` / `.btn.secondary` / `.btn.danger`, `.link`, `.dashed` (ajouter), `nav.bottom`.
- Boutons plier / déplier (`foldButton`) : toujours **en haut** de leur carte ou de leur liste, jamais au milieu.
- Zones tactiles : 44 px minimum. Une seule action principale par écran.

## Règles du projet
- Liste + maquette + « go » avant chaque lot. Lots groupés.
- Liens de droit vers la fiche « Mes droits » de l'appli ; seules les fiches gardent le lien vers le texte officiel.
- Même format de sauvegarde que l'appli Android (clés et valeurs identiques).
