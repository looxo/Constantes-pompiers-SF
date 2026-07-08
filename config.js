// config.js
// Configuration du bot "Bracelet Électronique"
// -> Seul fichier à modifier au quotidien.

module.exports = {
  // Rôles autorisés à poser/retirer un bracelet (staff de confiance)
  STAFF_ROLE_NAMES: [
    'Fondateur',
    'Co-fondateur',
    'Créateurs de SOS Serveur',
    'Créateur SOS Bot',
    'DIRECTION',
  ],

  // Tous les rôles interdits aux porteurs du bracelet
  // (de "Sauveteur" jusqu'à "Fondateur"/"DIRECTION", d'après tes captures d'écran)
  RESTRICTED_ROLE_NAMES: [
    'DIRECTION',
    'Créateur SOS Bot',
    'Créateurs de SOS Serveur',
    'Fondateur',
    'Co-fondateur',
    'Directeur',
    'Directeur adjoint',
    'ADMINISTRATION',
    'Responsable Général',
    'Responsable',
    'Gérant',
    'Gérant adjoint',
    'Administrateur',
    'MODÉRATION',
    'Modérateur',
    'Modérateur test',
    "L'Équipe",
    'TECHNIQUE',
    'Expert Discord',
    'Diagnosticeur',
    'Réparateur',
    'Sauveteur',
  ],

  // Mots/insultes supprimés automatiquement chez les porteurs du bracelet.
  // Ajoute/retire des mots ici librement, tout en minuscules et sans accents.
  BANNED_WORDS: [
    'connard', 'connasse', 'encule', 'pute', 'salope',
    'batard', 'pd', 'pede', 'negre', 'fdp', 'ntm',
    'ta mere', 'ta gueule', 'sale race', 'abruti',
    'debile', 'attarde', 'mongol', 'merde', 'con',
  ],

  // Salon où le bot log ses actions (suppression de message, retrait de rôle)
  // ID du salon, ou "" pour désactiver les logs
  LOG_CHANNEL_ID: '',

  // Délai (ms) avant l'auto-suppression du message d'avertissement dans le salon
  WARNING_AUTODELETE_MS: 6000,

  // Intervalle (ms) de la vérification périodique anti-contournement des rôles
  ROLE_CHECK_INTERVAL_MS: 5 * 60 * 1000,
};
