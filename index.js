const express = require("express");
const fs = require("fs");
const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  PermissionsBitField
} = require("discord.js");

// ================= EXPRESS SERVER =================
const app = express();

app.get("/", (req, res) => {
  res.send("Mili bot is alive");
});

const PORT = process.env.PORT || 10000;
app.listen(PORT, () => {
  console.log("Web server running on port " + PORT);
});

// ================= CONFIG =================
const TOKEN = process.env.TOKEN;
const CLIENT_ID = "1485229970946002994";
const GUILD_ID = "1434221318005588061";
const REPORT_CHANNEL_ID = "1507340363852152902";

// ================= STAFF SYSTEM =================
const STAFF_ROLE_IDS = [
  "1434221318345064592"
];

function isStaffOrOwner(member) {
  if (!member) return false;
  if (member.guild.ownerId === member.id) return true;

  return member.roles.cache.some(role =>
    STAFF_ROLE_IDS.includes(role.id)
  );
}

// ================= TOKEN CHECK =================
if (!TOKEN) {
  console.error("❌ TOKEN is missing in environment variables");
  process.exit(1);
}

// ================= FILE SYSTEM =================
const FILE = "./users.json";

if (!fs.existsSync(FILE)) {
  fs.writeFileSync(FILE, "{}");
}

let users = JSON.parse(fs.readFileSync(FILE));

// ================= MEMORY =================
let joinedToday = [];
let leftToday = [];
let dailyCookies = 0;
let goldenCookies = 0;
let messageStats = {};

// ================= CLIENT =================
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers
  ]
});

// ================= SAVE =================
function save() {
  fs.writeFileSync(FILE, JSON.stringify(users, null, 2));
}

// ================= USER =================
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

// ================= SLASH COMMANDS =================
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

const rest = new REST({ version: "10" }).setToken(TOKEN);

// ================= EVENTS =================

// JOIN
client.on("guildMemberAdd", member => {
  joinedToday.push(member.user.username);
});

// LEAVE
client.on("guildMemberRemove", member => {
  leftToday.push(member.user.username);
});

// ================= CHANNEL AUTO MESSAGES =================
client.on("channelCreate", async channel => {
  if (!channel.isTextBased()) return;

  const name = channel.name.toLowerCase();

  // 5 SECOND DELAY
  await new Promise(resolve => setTimeout(resolve, 5000));

  // STAFF APPLICATION
  if (name.startsWith("staff-application")) {
    await channel.send(
      `> Staff will be with you shortly but for now ᴘʟᴇᴀꜱᴇ ꜰɪʟʟ ᴏᴜᴛ ᴛʜɪꜱ ꜰᴏʀᴍ\nhttps://forms.gle/YKp9oRNRtTNdjRkW7`
    );
  }

  // SUPPORT
  if (name.startsWith("support")) {
    await channel.send(
`> Hi there! Please explain your issue in a clear and constructive way.
> Don’t hesitate to send screenshots so we can assist you better.
> Thank you, — SC.`
    );
  }

  // PARTNERSHIP
  if (name.startsWith("partnership")) {
    await channel.send(
`> Heyy! It’s Mili. Please send your server advertisement while the staff team reviews the ticket.
> Also, specify how you found our server and include any requests or partnership demands you may have.
> If you don’t have any, please say "none" after sending the advertisement.
> Thank you for your cooperation.`
    );
  }
});

// MESSAGE =================
client.on("messageCreate", async msg => {
  if (msg.author.bot) return;

  const content = msg.content.toLowerCase();
  const user = getUser(msg.author.id, msg.author.username);
  // OWNER COMMAND: MILI SAY HI TO ...
if (
  msg.guild &&
  msg.guild.id === GUILD_ID &&
  msg.author.id === msg.guild.ownerId &&
  content.startsWith("mili say hi to ")
) {
  const target = msg.content.slice(15).trim();

  if (!target) {
    return msg.reply("who should I say hi to?");
  }

  return msg.reply(`Hi ${target} !! wsp?`);
}

    // ================= OWNER + SPECIAL USER MILI REPLIES =================

  // OWNER REPLIES
  if (
    msg.guild &&
    msg.guild.id === GUILD_ID &&
    msg.author.id === msg.guild.ownerId &&
    (content === "mili" || content === "mils")
  ) {
    const replies = [
      "Yes Lily?",
      "I'm here Lily",
      "mm?"
    ];

    const randomReply =
      replies[Math.floor(Math.random() * replies.length)];

    return msg.reply(randomReply);
  }

  // SPECIAL USER REPLIES
  if (
    msg.guild &&
    msg.guild.id === GUILD_ID &&
    msg.author.id === "1469411903238312038" &&
    (content === "mili" || content === "mils")
  ) {
    const replies = [
      "ollie ollie ollie",
      "My my ain't that the servers cutie?",
      "Yes lollie?"
    ];

    const randomReply =
      replies[Math.floor(Math.random() * replies.length)];

    return msg.reply(randomReply);
  }

  // AFK RETURN
  if (user.afk) {
    user.afk = false;
    user.afkReason = "";
    save();
    msg.reply("welcome back, AFK removed");
  }

  // AFK MENTION
  msg.mentions.users.forEach(mentioned => {
    const mentionedUser = getUser(mentioned.id, mentioned.username);

    if (mentionedUser.afk) {
      msg.reply(`${mentioned.username} is currently AFK: ${mentionedUser.afkReason}`);
    }
  });

  // COOKIE SYSTEM
  const cookieMatches = content.match(/cookie/g);

  if (cookieMatches) {
    const amount = cookieMatches.length;

    user.cookies += amount;
    dailyCookies += amount;

    save();

    await msg.react("🍪");

    msg.reply(
      `🍪 you said "cookie" ${amount} time(s)\n📊 total: ${user.cookies}`
    );

    if (Math.random() < 0.01) {
      goldenCookies++;
      msg.reply("🌟 golden cookie found!");
    }
  }

  // SLEEP REACTIONS
  const sleepTriggers = [
    "goodnight","good night","sleep","sleeping","sleep tight","sleep well","night"
  ];

  if (sleepTriggers.some(word => content.includes(word))) {
    const reactions = ["🌙", "😴"];
    msg.react(reactions[Math.floor(Math.random() * reactions.length)]);
  }

  // BIRTHDAY
  if (content.includes("happy birthday")) {
    msg.reply("happy birthday love");
  }

  // ================= TIMEOUT (STAFF ONLY) =================
  if (content.startsWith("mili timeout")) {
    if (!isStaffOrOwner(msg.member)) {
      return msg.reply("only staff or owner can use this command.");
    }

    const member = msg.mentions.members.first();
    const args = content.split(" ");
    const minutes = parseInt(args[3]);

    if (!member || isNaN(minutes)) {
      return msg.reply("usage: mili timeout @user minutes");
    }

    await member.timeout(minutes * 60 * 1000);
    msg.reply(`Enjoy your timeout ${member} for ${minutes} minutes`);
  }

  // ================= UNTIMEOUT =================
  if (content.startsWith("mili untimeout")) {
    if (!isStaffOrOwner(msg.member)) {
      return msg.reply("only staff or owner can use this command.");
    }

    const member = msg.mentions.members.first();
    if (!member) return msg.reply("mention a user");

    await member.timeout(null);
    msg.reply(`timeout removed for ${member}`);
  }
});

// ================= DAILY REPORT =================
async function sendDailyReport() {
  const guild = client.guilds.cache.get(GUILD_ID);
  if (!guild) return;

  const channel = guild.channels.cache.get(REPORT_CHANNEL_ID);
  if (!channel) return;

  let mostActive = "none";
  let highest = 0;

  for (const u in messageStats) {
    if (messageStats[u] > highest) {
      highest = messageStats[u];
      mostActive = u;
    }
  }

  const report = `
Daily Server Report

Joined: ${joinedToday.length}
${joinedToday.map(u => `- ${u}`).join("\n") || "none"}

Left: ${leftToday.length}
${leftToday.map(u => `- ${u}`).join("\n") || "none"}

Most Active User:
${mostActive} — ${highest} messages

Cookies Today:
${dailyCookies}

Golden Cookies:
${goldenCookies}
`;

  await channel.send(report);

  joinedToday = [];
  leftToday = [];
  dailyCookies = 0;
  goldenCookies = 0;
  messageStats = {};
}

// CHECK EVERY MINUTE
setInterval(async () => {
  const now = new Date();

  // 12:00 AM
  if (now.getHours() === 0 && now.getMinutes() === 0) {
    await sendDailyReport();
  }
}, 60000);

// ================= SLASH COMMANDS =================
client.on("interactionCreate", async interaction => {
  if (!interaction.isChatInputCommand()) return;

  const user = getUser(interaction.user.id, interaction.user.username);

  if (interaction.commandName === "cookies") {
    return interaction.reply(`${interaction.user.username} has ${user.cookies} cookies`);
  }

  if (interaction.commandName === "cookietop") {
    const topUsers = Object.values(users)
      .sort((a, b) => b.cookies - a.cookies)
      .slice(0, 10);

    const leaderboard = topUsers
      .map((u, i) => `${i + 1}. ${u.username} — ${u.cookies}`)
      .join("\n");

    return interaction.reply(`Cookie Leaderboard\n\n${leaderboard}`);
  }

  if (interaction.commandName === "afk") {
    const reason = interaction.options.getString("reason");

    user.afk = true;
    user.afkReason = reason;
    save();

    return interaction.reply(`you are now AFK: ${reason}`);
  }
});

// ================= READY =================
client.once("ready", async () => {
  console.log(`Mili online as ${client.user.tag}`);

  try {
    await rest.put(
      Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
      { body: commands }
    );

    console.log("Slash commands registered.");
  } catch (err) {
    console.error(err);
  }
});

// ================= SAFETY =================
client.on("error", console.error);
process.on("unhandledRejection", console.error);

// ================= LOGIN =================
client.login(TOKEN);
