/**
 * BOT "BRACELET ÉLECTRONIQUE"
 * ----------------------------------
 * Bot Discord de restriction/surveillance, séparé de tes autres bots.
 *
 * Ce que fait le bot pour chaque membre placé sous bracelet :
 *   - Filtre anti-insultes : tout message contenant un mot interdit est supprimé
 *   - Retrait immédiat de tout rôle listé dans config.RESTRICTED_ROLE_NAMES
 *     (de "Sauveteur" jusqu'à "Fondateur"/"DIRECTION")
 *   - Surveillance continue : si un rôle interdit est redonné manuellement,
 *     le bot le retire automatiquement (événement + vérification périodique)
 *
 * Stockage : fichier JSON local (data/bracelet.json). Aucune base de données.
 * Toute la config (rôles, mots interdits, staff) est dans config.js.
 */

const {
  Client,
  GatewayIntentBits,
  Partials,
  EmbedBuilder,
  SlashCommandBuilder,
  REST,
  Routes,
} = require('discord.js');
const fs = require('fs');
const path = require('path');
require('dotenv').config();
const config = require('./config.js');

// ----------------------------------------------------------------
// VARIABLES D'ENVIRONNEMENT
// ----------------------------------------------------------------
const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID; // optionnel : déploiement instantané sur 1 serveur

if (!TOKEN || !CLIENT_ID) {
  console.error('❌ DISCORD_TOKEN et CLIENT_ID doivent être définis (variables d\'environnement / .env).');
  process.exit(1);
}

const DATA_PATH = path.join(__dirname, 'data', 'bracelet.json');

// ----------------------------------------------------------------
// STOCKAGE JSON
// ----------------------------------------------------------------
function loadData() {
  if (!fs.existsSync(DATA_PATH)) {
    fs.mkdirSync(path.dirname(DATA_PATH), { recursive: true });
    fs.writeFileSync(DATA_PATH, JSON.stringify({ users: {} }, null, 2));
  }
  return JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
}

function saveData(data) {
  fs.writeFileSync(DATA_PATH, JSON.stringify(data, null, 2));
}

function isBraceled(userId) {
  return Boolean(loadData().users[userId]);
}

function addBracelet(userId, reason, moderatorId) {
  const data = loadData();
  data.users[userId] = {
    reason: reason || 'Non précisée',
    by: moderatorId,
    since: new Date().toISOString(),
    warnings: 0,
  };
  saveData(data);
}

function removeBracelet(userId) {
  const data = loadData();
  delete data.users[userId];
  saveData(data);
}

function incrementWarning(userId) {
  const data = loadData();
  if (!data.users[userId]) return 0;
  data.users[userId].warnings = (data.users[userId].warnings || 0) + 1;
  saveData(data);
  return data.users[userId].warnings;
}

// ----------------------------------------------------------------
// FILTRE ANTI-INSULTES
// ----------------------------------------------------------------
function normalize(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // enlève les accents
    .replace(/[^a-z0-9\s]/g, ' ');   // enlève ponctuation
}

function containsInsult(content) {
  const clean = normalize(content);
  return config.BANNED_WORDS.some((word) => {
    const w = normalize(word);
    const regex = new RegExp(`\\b${w.replace(/\s+/g, '\\s+')}\\b`, 'i');
    return regex.test(clean);
  });
}

// ----------------------------------------------------------------
// CLIENT DISCORD
// ----------------------------------------------------------------
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
  ],
  partials: [Partials.Message, Partials.Channel],
});

// ----------------------------------------------------------------
// SLASH COMMANDS
// ----------------------------------------------------------------
const commands = [
  new SlashCommandBuilder()
    .setName('bracelet')
    .setDescription('Gérer le bracelet électronique')
    .addSubcommand((sub) =>
      sub
        .setName('ajouter')
        .setDescription('Place un membre sous bracelet électronique')
        .addUserOption((opt) => opt.setName('membre').setDescription('Membre à restreindre').setRequired(true))
        .addStringOption((opt) => opt.setName('raison').setDescription('Raison').setRequired(false)),
    )
    .addSubcommand((sub) =>
      sub
        .setName('retirer')
        .setDescription('Retire le bracelet électronique à un membre')
        .addUserOption((opt) => opt.setName('membre').setDescription('Membre à libérer').setRequired(true)),
    )
    .addSubcommand((sub) =>
      sub
        .setName('status')
        .setDescription('Vérifie si un membre est sous bracelet')
        .addUserOption((opt) => opt.setName('membre').setDescription('Membre à vérifier').setRequired(true)),
    )
    .addSubcommand((sub) => sub.setName('liste').setDescription('Liste tous les membres sous bracelet')),
].map((cmd) => cmd.toJSON());

async function deployCommands() {
  const rest = new REST({ version: '10' }).setToken(TOKEN);
  try {
    if (GUILD_ID) {
      await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: commands });
      console.log('✅ Commandes déployées sur le serveur (instantané).');
    } else {
      await rest.put(Routes.applicationCommands(CLIENT_ID), { body: commands });
      console.log("✅ Commandes déployées globalement (jusqu'à 1h de délai).");
    }
  } catch (err) {
    console.error('❌ Erreur déploiement commandes :', err);
  }
}

// ----------------------------------------------------------------
// PERMISSIONS STAFF (basé sur le nom des rôles, cf config.js)
// ----------------------------------------------------------------
function isStaff(member) {
  return member.roles.cache.some((r) => config.STAFF_ROLE_NAMES.includes(r.name));
}

// ----------------------------------------------------------------
// LOGS
// ----------------------------------------------------------------
async function sendLog(guild, text) {
  if (!config.LOG_CHANNEL_ID) return;
  const channel = await guild.channels.fetch(config.LOG_CHANNEL_ID).catch(() => null);
  if (channel && channel.isTextBased()) {
    channel.send(text).catch(() => {});
  }
}

// ----------------------------------------------------------------
// RETRAIT AUTOMATIQUE DES RÔLES INTERDITS
// ----------------------------------------------------------------
async function stripRestrictedRoles(member) {
  const toRemove = member.roles.cache.filter((r) => config.RESTRICTED_ROLE_NAMES.includes(r.name));
  if (toRemove.size === 0) return;
  try {
    await member.roles.remove(toRemove, 'Bracelet électronique : rôle interdit retiré automatiquement');
    const names = toRemove.map((r) => r.name).join(', ');
    console.log(`🔒 Rôles retirés à ${member.user.tag}: ${names}`);
    await sendLog(member.guild, `🔒 Rôle(s) retiré(s) à <@${member.id}> (bracelet actif) : ${names}`);
  } catch (err) {
    console.error('Erreur retrait rôle :', err);
  }
}

// ----------------------------------------------------------------
// ÉVÉNEMENTS
// ----------------------------------------------------------------
client.once('ready', async () => {
  console.log(`🔗 Connecté en tant que ${client.user.tag}`);
  await deployCommands();

  // Vérification périodique : contrer tout contournement manuel
  setInterval(async () => {
    const data = loadData();
    const ids = Object.keys(data.users);
    if (ids.length === 0) return;
    for (const guild of client.guilds.cache.values()) {
      for (const id of ids) {
        const member = await guild.members.fetch(id).catch(() => null);
        if (member) await stripRestrictedRoles(member);
      }
    }
  }, config.ROLE_CHECK_INTERVAL_MS);
});

// Un rôle est ajouté manuellement -> vérif immédiate si membre bracelé
client.on('guildMemberUpdate', async (oldMember, newMember) => {
  if (isBraceled(newMember.id)) {
    await stripRestrictedRoles(newMember);
  }
});

// Filtre anti-insultes sur les messages des membres bracelés
client.on('messageCreate', async (message) => {
  if (message.author.bot || !message.guild) return;
  if (!isBraceled(message.author.id)) return;

  if (containsInsult(message.content)) {
    try {
      await message.delete();
      const count = incrementWarning(message.author.id);
      const warnEmbed = new EmbedBuilder()
        .setColor(0xff0000)
        .setDescription(
          `🔇 Message supprimé — <@${message.author.id}> est sous bracelet électronique et ne peut pas tenir de propos insultants.\n` +
          `Avertissement n°${count}`,
        );
      const warnMsg = await message.channel.send({ embeds: [warnEmbed] });
      setTimeout(() => warnMsg.delete().catch(() => {}), config.WARNING_AUTODELETE_MS);
      await sendLog(message.guild, `🔇 Message de <@${message.author.id}> supprimé (insulte) — avertissement n°${count}`);
    } catch (err) {
      console.error('Erreur suppression message :', err);
    }
  }
});

// Gestion des slash commands
client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName !== 'bracelet') return;

  const sub = interaction.options.getSubcommand();

  if (['ajouter', 'retirer'].includes(sub) && !isStaff(interaction.member)) {
    return interaction.reply({ content: "❌ Tu n'as pas la permission d'utiliser cette commande.", ephemeral: true });
  }

  if (sub === 'ajouter') {
    const target = interaction.options.getUser('membre');
    const reason = interaction.options.getString('raison') || 'Non précisée';
    const member = await interaction.guild.members.fetch(target.id).catch(() => null);
    if (!member) return interaction.reply({ content: '❌ Membre introuvable sur ce serveur.', ephemeral: true });

    addBracelet(target.id, reason, interaction.user.id);
    await stripRestrictedRoles(member);

    const embed = new EmbedBuilder()
      .setColor(0xff4500)
      .setTitle('🔒 Bracelet électronique activé')
      .addFields(
        { name: 'Membre', value: `<@${target.id}>`, inline: true },
        { name: 'Raison', value: reason, inline: true },
        { name: 'Par', value: `<@${interaction.user.id}>`, inline: true },
      )
      .setTimestamp();
    await sendLog(interaction.guild, `🔒 Bracelet posé sur <@${target.id}> par <@${interaction.user.id}> — ${reason}`);
    return interaction.reply({ embeds: [embed] });
  }

  if (sub === 'retirer') {
    const target = interaction.options.getUser('membre');
    if (!isBraceled(target.id)) {
      return interaction.reply({ content: "ℹ️ Ce membre n'est pas sous bracelet.", ephemeral: true });
    }
    removeBracelet(target.id);
    const embed = new EmbedBuilder()
      .setColor(0x2ecc71)
      .setDescription(`🔓 <@${target.id}> a été libéré du bracelet électronique par <@${interaction.user.id}>.`);
    await sendLog(interaction.guild, `🔓 Bracelet retiré de <@${target.id}> par <@${interaction.user.id}>`);
    return interaction.reply({ embeds: [embed] });
  }

  if (sub === 'status') {
    const target = interaction.options.getUser('membre');
    const data = loadData();
    const info = data.users[target.id];
    if (!info) {
      return interaction.reply({ content: `ℹ️ <@${target.id}> n'est pas sous bracelet.`, ephemeral: true });
    }
    const embed = new EmbedBuilder()
      .setColor(0xff4500)
      .setTitle('🔒 Statut bracelet électronique')
      .addFields(
        { name: 'Membre', value: `<@${target.id}>`, inline: true },
        { name: 'Raison', value: info.reason, inline: true },
        { name: 'Placé par', value: `<@${info.by}>`, inline: true },
        { name: 'Depuis', value: `<t:${Math.floor(new Date(info.since).getTime() / 1000)}:R>`, inline: true },
        { name: 'Avertissements', value: String(info.warnings || 0), inline: true },
      );
    return interaction.reply({ embeds: [embed], ephemeral: true });
  }

  if (sub === 'liste') {
    const data = loadData();
    const ids = Object.keys(data.users);
    if (ids.length === 0) {
      return interaction.reply({ content: "✅ Personne n'est actuellement sous bracelet électronique.", ephemeral: true });
    }
    const lines = ids.map((id) => `• <@${id}> — ${data.users[id].reason}`);
    const embed = new EmbedBuilder()
      .setColor(0xff4500)
      .setTitle(`🔒 Membres sous bracelet (${ids.length})`)
      .setDescription(lines.join('\n'));
    return interaction.reply({ embeds: [embed], ephemeral: true });
  }
});

client.login(TOKEN);
