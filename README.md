# 🔒 Bracelet Électronique — Bot Discord

Bot de restriction/surveillance : place un membre "sous bracelet" pour lui
supprimer automatiquement toute insulte, et lui retirer/bloquer tous les
rôles listés (de `Sauveteur` jusqu'à `Fondateur` / `DIRECTION`).

## Fonctionnement

- **Filtre anti-insultes** : chaque message d'un membre sous bracelet est
  scanné ; s'il contient un mot de la liste noire (`config.js`), le message
  est supprimé instantanément et un avertissement compteur s'affiche
  (auto-supprimé après quelques secondes).
- **Blocage des rôles** : dès qu'un membre est placé sous bracelet, tous ses
  rôles listés dans `RESTRICTED_ROLE_NAMES` lui sont retirés. Si quelqu'un
  lui redonne un de ces rôles manuellement, le bot le retire à nouveau
  (déclenché immédiatement + vérification toutes les 5 minutes en secours).
- **Stockage local** : `data/bracelet.json`, pas de base de données externe.

## Installation

```bash
git clone <ton-repo>
cd bracelet-bot
npm install
cp .env.example .env
```

Remplis `.env` :
```
DISCORD_TOKEN=le_token_du_bot
CLIENT_ID=l_application_id
GUILD_ID=l_id_du_serveur   # optionnel, déploiement instantané des commandes
```

Puis lance :
```bash
npm start
```

## Configuration (`config.js`)

Tout se règle dans ce fichier, pas besoin de toucher à `index.js` :

| Clé | Rôle |
|---|---|
| `STAFF_ROLE_NAMES` | Rôles autorisés à utiliser `/bracelet ajouter` et `/bracelet retirer` |
| `RESTRICTED_ROLE_NAMES` | Tous les rôles interdits aux membres bracelés |
| `BANNED_WORDS` | Liste de mots supprimés automatiquement |
| `LOG_CHANNEL_ID` | Salon de logs (vide = désactivé) |
| `WARNING_AUTODELETE_MS` | Délai avant suppression du message d'avertissement |
| `ROLE_CHECK_INTERVAL_MS` | Fréquence de la vérification anti-contournement |

⚠️ Les rôles interdits et rôles staff sont comparés **par nom exact**
(sensible aux accents/majuscules). Si tu renommes un rôle Discord, pense à
mettre à jour `config.js`.

## Commandes

| Commande | Effet |
|---|---|
| `/bracelet ajouter @membre [raison]` | Place le membre sous bracelet, retire ses rôles interdits |
| `/bracelet retirer @membre` | Libère le membre |
| `/bracelet status @membre` | Affiche raison, date, nombre d'avertissements |
| `/bracelet liste` | Liste tous les membres actuellement sous bracelet |

## Permissions du bot à activer (Developer Portal)

- **Privileged Gateway Intents** : `MESSAGE CONTENT INTENT` et
  `SERVER MEMBERS INTENT` (obligatoires, sinon le filtre et le suivi des
  rôles ne fonctionnent pas).
- **Permissions à inviter** : `Manage Roles`, `Manage Messages`,
  `Send Messages`, `Read Message History`, `Use Application Commands`.
- Le rôle du bot doit être **placé au-dessus** de tous les rôles listés
  dans `RESTRICTED_ROLE_NAMES` dans la hiérarchie du serveur, sinon il ne
  pourra pas les retirer.

## Déploiement sur Zenode

1. Pousse ce dossier sur GitHub.
2. Connecte le repo à Zenode, définis les variables d'environnement
   (`DISCORD_TOKEN`, `CLIENT_ID`, `GUILD_ID`) dans les paramètres du projet.
3. Commande de démarrage : `npm start`.
4. `data/bracelet.json` est régénéré automatiquement au premier lancement —
   pense à vérifier que le volume/stockage persiste entre les redéploiements
   si tu veux garder l'historique des bracelets (sinon la liste repart à
   zéro à chaque déploiement).
