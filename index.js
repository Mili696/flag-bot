```js
const fs = require("fs");
const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  PermissionsBitField
} = require("discord.js");

// ===== CONFIG =====
const TOKEN = process.env.TOKEN;
const CLIENT_ID = "1485229970946002994";
const GUILD_ID = "1434221318005588061";
const REPORT_CHANNEL_ID = "1507340363852152902";

// ===== FILES =====
const FILE = "./users.json";

if (!fs.existsSync(FILE)) {
  fs.writeFileSync(FILE, "{}");
}

let users = JSON.parse(fs.readFileSync(FILE));

// ===== DATA =====
let joinedToday = [];
let leftToday = [];
let dailyCookies = 0;
let goldenCookies = 0;
let messageStats = {};

// ===== CLIENT =====
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers
  ]
});

// ===== SAVE =====
function save() {
  fs.writeFileSync(FILE, JSON.stringify(users, null, 2));
}

// ===== USER =====
function getUser(id, username) {
  if (!users[id]) {
    users[id] = {
      username,
      cookies: 0,
      afk: false,
      afkReason: ""
    };
  }

  return users[id];
}

// ===== COMMANDS =====
const commands = [
  new SlashCommandBuilder()
    .setName("cookies")
    .setDescription("View your cookie count"),

  new SlashCommandBuilder()
    .setName("cookietop")
    .setDescription("View cookie leaderboard"),

  new SlashCommandBuilder()
    .setName("afk")
    .setDescription("Set your AFK status")
    .addStringOption(option =>
      option
        .setName("reason")
        .setDescription("Why are you AFK?")
        .setRequired(true)
    )
].map(cmd => cmd.toJSON());

// ===== REGISTER =====
const rest = new REST({ version: "10" }).setToken(TOKEN);

(async () => {
  try {
    await rest.put(
      Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
      { body: commands }
    );

    console.log("Slash commands registered.");
  } catch (err) {
    console.error(err);
  }
})();

// ===== JOIN TRACKING =====
client.on("guildMemberAdd", member => {
  joinedToday.push(member.user.username);
});

// ===== LEAVE TRACKING =====
client.on("guildMemberRemove", member => {
  leftToday.push(member.user.username);
});

// ===== MESSAGE EVENT =====
client.on("messageCreate", async msg => {
  if (msg.author.bot) return;

  const content = msg.content.toLowerCase();
  const user = getUser(msg.author.id, msg.author.username);

  // ===== MESSAGE STATS =====
  if (!messageStats[msg.author.username]) {
    messageStats[msg.author.username] = 0;
  }

  messageStats[msg.author.username]++;

  // ===== REMOVE AFK =====
  if (user.afk) {
    user.afk = false;
    user.afkReason = "";

    save();

    msg.reply("welcome back, AFK removed");
  }

  // ===== AFK MENTIONS =====
  msg.mentions.users.forEach(mentioned => {
    const mentionedUser = getUser(
      mentioned.id,
      mentioned.username
    );

    if (mentionedUser.afk) {
      msg.reply(
        `${mentioned.username} is currently AFK: ${mentionedUser.afkReason}`
      );
    }
  });

  // ===== COOKIE SYSTEM =====
  const cookieMatches = content.match(/cookie/g);

  if (cookieMatches) {
    const amount = cookieMatches.length;

    user.cookies += amount;
    dailyCookies += amount;

    await msg.react("🍪");

    // occasional reply
    if (Math.random() < 0.15) {
      msg.reply("another cookie added");
    }

    // rare golden cookie
    if (Math.random() < 0.01) {
      goldenCookies++;

      msg.reply("golden cookie found");
    }

    save();
  }

  // ===== SLEEP REACTIONS =====
  const sleepTriggers = [
    "goodnight",
    "good night",
    "sleep",
    "sleeping",
    "sleep tight",
    "sleep well",
    "night"
  ];

  if (sleepTriggers.some(word => content.includes(word))) {
    const reactions = ["🌙", "😴"];

    const reaction =
      reactions[Math.floor(Math.random() * reactions.length)];

    msg.react(reaction);
  }

  // ===== BIRTHDAY =====
  if (content.includes("happy birthday")) {
    msg.reply("happy birthday love");
  }

  // ===== TIMEOUT =====
  if (content.startsWith("mili timeout")) {

    if (
      !msg.member.permissions.has(
        PermissionsBitField.Flags.ModerateMembers
      )
    ) {
      return;
    }

    const member = msg.mentions.members.first();

    const args = content.split(" ");
    const minutes = parseInt(args[3]);

    if (!member || isNaN(minutes)) {
      return msg.reply(
        "usage: mili timeout @user minutes"
      );
    }

    await member.timeout(
      minutes * 60 * 1000
    );

    msg.reply(
      `enjoy your timeout ${member} — ${minutes} minutes`
    );
  }

  // ===== UNTIMEOUT =====
  if (content.startsWith("mili untimeout")) {

    if (
      !msg.member.permissions.has(
        PermissionsBitField.Flags.ModerateMembers
      )
    ) {
      return;
    }

    const member = msg.mentions.members.first();

    if (!member) {
      return;
    }

    await member.timeout(null);

    msg.reply(
      `timeout removed for ${member}`
    );
  }

  // ===== TICKET ASSISTANT =====
  if (
    msg.channel.name &&
    msg.channel.name.startsWith("staff-application")
  ) {

    const recentMessages = await msg.channel.messages.fetch({
      limit: 10
    });

    const alreadySent = recentMessages.some(
      m =>
        m.author.id === client.user.id &&
        m.content.includes("ᴘʟᴇᴀꜱᴇ ꜰɪʟʟ ᴏᴜᴛ")
    );

    if (!alreadySent) {

      msg.channel.send(
`> ᴘʟᴇᴀꜱᴇ ꜰɪʟʟ ᴏᴜᴛ ᴛʜɪꜱ ꜰᴏʀᴍ, ᴛʜᴀɴᴋꜱ ꜰᴏʀ ᴜʀ ᴛɪᴍᴇ ~ꜱᴄ 
https://forms.gle/YKp9oRNRtTNdjRkW7`
      );
    }
  }
});

// ===== DAILY REPORT =====
setInterval(async () => {

  const guild = client.guilds.cache.get(GUILD_ID);

  if (!guild) return;

  const channel =
    guild.channels.cache.get(REPORT_CHANNEL_ID);

  if (!channel) return;

  let mostActive = "none";
  let highest = 0;

  for (const user in messageStats) {
    if (messageStats[user] > highest) {
      highest = messageStats[user];
      mostActive = user;
    }
  }

  const report =
`Daily Server Report

Joined: ${joinedToday.length}
${joinedToday.map(u => `- ${u}`).join("\n") || "none"}

Left: ${leftToday.length}
${leftToday.map(u => `- ${u}`).join("\n") || "none"}

Most Active User:
${mostActive} — ${highest} messages

Cookies Today:
${dailyCookies}

Golden Cookies:
${goldenCookies}`;

  channel.send(report);

  // reset
  joinedToday = [];
  leftToday = [];
  dailyCookies = 0;
  goldenCookies = 0;
  messageStats = {};

}, 86400000);

// ===== SLASH COMMANDS =====
client.on("interactionCreate", async interaction => {

  if (!interaction.isChatInputCommand()) return;

  const user = getUser(
    interaction.user.id,
    interaction.user.username
  );

  // ===== /cookies =====
  if (interaction.commandName === "cookies") {

    return interaction.reply(
      `${interaction.user.username} has ${user.cookies} cookies`
    );
  }

  // ===== /cookietop =====
  if (interaction.commandName === "cookietop") {

    const topUsers = Object.values(users)
      .sort((a, b) => b.cookies - a.cookies)
      .slice(0, 10);

    const leaderboard = topUsers
      .map(
        (u, i) =>
          `${i + 1}. ${u.username} — ${u.cookies}`
      )
      .join("\n");

    return interaction.reply(
      `Cookie Leaderboard\n\n${leaderboard}`
    );
  }

  // ===== /afk =====
  if (interaction.commandName === "afk") {

    const reason =
      interaction.options.getString("reason");

    user.afk = true;
    user.afkReason = reason;

    save();

    return interaction.reply(
      `you are now AFK: ${reason}`
    );
  }
});

// ===== READY =====
client.once("ready", () => {
  console.log(`Mili online as ${client.user.tag}`);
});

// ===== LOGIN =====
client.login(TOKEN);
```
