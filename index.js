
const express = require("express");
const fs = require("fs");
const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder
} = require("discord.js");

// ================= EXPRESS KEEPALIVE =================
const app = express();

app.get("/", (_req, res) => {
  res.send("Mili bot is alive");
});

const PORT = process.env.PORT || 10000;
app.listen(PORT, () => {
  console.log(`Web server running on port ${PORT}`);
});

// ================= CONFIG =================
const TOKEN = process.env.TOKEN;
const CLIENT_ID = "1485229970946002994";
const GUILD_ID = "1434221318005588061";
const REPORT_CHANNEL_ID = "1507340363852152902";

// Optional: set BOT_TIME_ZONE in your hosting environment, e.g. Asia/Beirut.
// If not set, the host machine's local time zone is used.
const BOT_TIME_ZONE = process.env.BOT_TIME_ZONE || undefined;

const STAFF_ROLE_IDS = [
  "1434221318345064592"
];

const URIEL_USER_ID = "1564186908052033557";
const OTHER_SPECIAL_USER_ID = "1469411903238312038";

// ================= CONFIG VALIDATION =================
if (!TOKEN) {
  console.error("TOKEN is missing from environment variables.");
  process.exit(1);
}

// ================= FILE STORAGE =================
const USERS_FILE = "./users.json";
const DAILY_FILE = "./daily_stats.json";

function readJsonFile(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify(fallback, null, 2));
      return fallback;
    }

    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : fallback;
  } catch (error) {
    console.error(`Could not read ${filePath}:`, error);
    throw new Error(`${filePath} is invalid. Fix or restore the JSON file before starting Mili.`);
  }
}

function writeJsonFile(filePath, data) {
  const temporaryPath = `${filePath}.tmp`;
  fs.writeFileSync(temporaryPath, JSON.stringify(data, null, 2));
  fs.renameSync(temporaryPath, filePath);
}

let users = readJsonFile(USERS_FILE, {});

function saveUsers() {
  writeJsonFile(USERS_FILE, users);
}

// ================= DATE / DAILY STATS =================
function getDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: BOT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);

  const values = {};
  for (const part of parts) {
    if (part.type !== "literal") values[part.type] = part.value;
  }

  return `${values.year}-${values.month}-${values.day}`;
}

function makeEmptyDailyStats(dateKey) {
  return {
    date: dateKey,
    joined: [],
    left: [],
    cookies: 0,
    goldenCookies: 0,
    messages: {}
  };
}

let dailyStats = readJsonFile(DAILY_FILE, makeEmptyDailyStats(getDateKey()));

if (
  typeof dailyStats.date !== "string" ||
  !Array.isArray(dailyStats.joined) ||
  !Array.isArray(dailyStats.left) ||
  !dailyStats.messages ||
  typeof dailyStats.messages !== "object"
) {
  console.error("daily_stats.json has an unexpected format.");
  process.exit(1);
}

dailyStats.cookies = Number(dailyStats.cookies) || 0;
dailyStats.goldenCookies = Number(dailyStats.goldenCookies) || 0;

function saveDailyStats() {
  writeJsonFile(DAILY_FILE, dailyStats);
}

// ================= DISCORD CLIENT =================
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers
  ]
});

const rest = new REST({ version: "10" }).setToken(TOKEN);

// ================= USER HELPERS =================
function getUser(id, username) {
  if (!users[id]) {
    users[id] = { username, cookies: 0 };
    saveUsers();
  } else if (users[id].username !== username) {
    users[id].username = username;
    saveUsers();
  }

  if (typeof users[id].cookies !== "number") {
    users[id].cookies = Number(users[id].cookies) || 0;
    saveUsers();
  }

  return users[id];
}

function isStaffOrOwner(member) {
  if (!member) return false;
  if (member.id === member.guild.ownerId) return true;

  return member.roles.cache.some(role => STAFF_ROLE_IDS.includes(role.id));
}

function isTargetGuild(message) {
  return Boolean(message.guild && message.guild.id === GUILD_ID);
}

// ================= SLASH COMMAND DEFINITIONS =================
const commands = [
  new SlashCommandBuilder()
    .setName("cookies")
    .setDescription("View your cookie count"),

  new SlashCommandBuilder()
    .setName("cookietop")
    .setDescription("View the cookie leaderboard")
].map(command => command.toJSON());

// ================= DAILY REPORT =================
async function sendDailyReportFor(stats) {
  const guild = await client.guilds.fetch(GUILD_ID);
  const channel = await guild.channels.fetch(REPORT_CHANNEL_ID);

  if (!channel || !channel.isTextBased() || !channel.send) {
    throw new Error("The daily report channel is missing or is not a text channel.");
  }

  let mostActive = "none";
  let highest = 0;

  for (const [userId, entry] of Object.entries(stats.messages)) {
    const count = Number(entry.count) || 0;

    if (count > highest) {
      highest = count;
      mostActive = entry.username || userId;
    }
  }

  const report = [
    `Daily Server Report — ${stats.date}`,
    "",
    `Joined: ${stats.joined.length}`,
    stats.joined.length ? stats.joined.map(name => `- ${name}`).join("\n") : "none",
    "",
    `Left: ${stats.left.length}`,
    stats.left.length ? stats.left.map(name => `- ${name}`).join("\n") : "none",
    "",
    "Most Active User:",
    `${mostActive} — ${highest} messages`,
    "",
    `Cookies Today: ${stats.cookies}`,
    `Golden Cookies: ${stats.goldenCookies}`
  ].join("\n");

  await channel.send(report);
}

let rolloverInProgress = false;

async function checkForNewDay() {
  if (rolloverInProgress) return;

  const today = getDateKey();
  if (dailyStats.date === today) return;

  rolloverInProgress = true;

  try {
    // Send the previous day's report before resetting its saved statistics.
    await sendDailyReportFor(dailyStats);
    dailyStats = makeEmptyDailyStats(today);
    saveDailyStats();
    console.log(`Daily report sent for ${today}.`);
  } catch (error) {
    console.error("Could not send/reset the daily report. Will retry:", error);
  } finally {
    rolloverInProgress = false;
  }
}

// ================= MEMBER JOIN / LEAVE =================
client.on("guildMemberAdd", member => {
  if (member.guild.id !== GUILD_ID) return;

  dailyStats.joined.push(member.user.username);
  saveDailyStats();
});

client.on("guildMemberRemove", member => {
  if (member.guild.id !== GUILD_ID) return;

  dailyStats.left.push(member.user.username);
  saveDailyStats();
});

// ================= NEW CHANNEL AUTO MESSAGES =================
client.on("channelCreate", async channel => {
  try {
    if (
      !channel.guild ||
      channel.guild.id !== GUILD_ID ||
      !channel.isTextBased() ||
      typeof channel.name !== "string" ||
      typeof channel.send !== "function"
    ) {
      return;
    }

    const name = channel.name.toLowerCase();

    await new Promise(resolve => setTimeout(resolve, 5000));

    if (name.startsWith("staff-application")) {
      await channel.send(
        "> Staff will be with you shortly but for now ᴘʟᴇᴀꜱᴇ ꜰɪʟʟ ᴏᴜᴛ ᴛʜɪꜱ ꜰᴏʀᴍ\nhttps://forms.gle/YKp9oRNRtTNdjRkW7"
      );
    } else if (name.startsWith("support")) {
      await channel.send(
        "> Hi there! Please explain your issue in a clear and constructive way.\n" +
        "> Don’t hesitate to send screenshots so we can assist you better.\n" +
        "> Thank you, — SC."
      );
    } else if (name.startsWith("partnership")) {
      await channel.send(
        "> Heyy! It’s Mili. Please send your server advertisement while the staff team reviews the ticket.\n" +
        "> Also, specify how you found our server and include any requests or partnership demands you may have.\n" +
        '> If you don’t have any, please say "none" after sending the advertisement.\n' +
        "> Thank you for your cooperation."
      );
    }
  } catch (error) {
    console.error("New-channel auto message failed:", error);
  }
});

// ================= MESSAGE COMMANDS =================
client.on("messageCreate", async message => {
  try {
    if (message.author.bot) return;

    const content = message.content.trim().toLowerCase();
    const user = getUser(message.author.id, message.author.username);
    const inTargetGuild = isTargetGuild(message);

    // Count all non-bot messages in the configured server.
    if (inTargetGuild) {
      const previous = dailyStats.messages[message.author.id];

      dailyStats.messages[message.author.id] = {
        username: message.author.username,
        count: (Number(previous?.count) || 0) + 1
      };

      saveDailyStats();
    }

    // Always process moderation commands before ordinary triggers.
    if (inTargetGuild && /^(?:m|mili)\s+ban\b/i.test(content)) {
      if (!isStaffOrOwner(message.member)) {
        return message.reply("Only staff or the server owner can use this command.");
      }

      const target = message.mentions.members.first();

      if (!target) {
        return message.reply("Usage: M ban @user [reason]");
      }

      if (target.id === message.author.id) {
        return message.reply("You cannot ban yourself.");
      }

      if (target.id === message.guild.ownerId) {
        return message.reply("The server owner cannot be banned.");
      }

      if (!target.bannable) {
        return message.reply("I cannot ban that member. Check that I have Ban Members permission and the correct role position.");
      }

      const reason = message.content
        .trim()
        .replace(/^(?:m|mili)\s+ban\b/i, "")
        .replace(/<@!?\d+>/, "")
        .trim() || `Banned by ${message.author.tag}`;

      try {
        await target.ban({ reason });
        return message.reply(`🔨 ${target.user.tag} has been banned. Reason: ${reason}`);
      } catch (error) {
        console.error("Ban command failed:", error);
        return message.reply("I couldn't ban that member. Check my Ban Members permission and role hierarchy.");
      }
    }

    if (inTargetGuild && /^mili\s+timeout\b/i.test(content)) {
      if (!isStaffOrOwner(message.member)) {
        return message.reply("Only staff or the server owner can use this command.");
      }

      const target = message.mentions.members.first();
      const match = message.content.trim().match(/^mili\s+timeout\s+<@!?\d+>\s+(\d+)\s*$/i);
      const minutes = match ? Number(match[1]) : NaN;

      if (!target || !Number.isInteger(minutes) || minutes < 1 || minutes > 40320) {
        return message.reply("Usage: mili timeout @user minutes (1–40320 minutes).");
      }

      if (!target.moderatable) {
        return message.reply("I cannot timeout that member. Check my Moderate Members permission and role position.");
      }

      try {
        await target.timeout(minutes * 60 * 1000, `Timed out by ${message.author.tag}`);
        return message.reply(`Enjoy your timeout ${target} for ${minutes} minutes.`);
      } catch (error) {
        console.error("Timeout command failed:", error);
        return message.reply("I couldn't timeout that member. Check my permissions and role hierarchy.");
      }
    }

    if (inTargetGuild && /^mili\s+untimeout\b/i.test(content)) {
      if (!isStaffOrOwner(message.member)) {
        return message.reply("Only staff or the server owner can use this command.");
      }

      const target = message.mentions.members.first();

      if (!target) {
        return message.reply("Usage: mili untimeout @user");
      }

      if (!target.moderatable) {
        return message.reply("I cannot remove that timeout. Check my Moderate Members permission and role position.");
      }

      try {
        await target.timeout(null, `Timeout removed by ${message.author.tag}`);
        return message.reply(`Timeout removed for ${target}.`);
      } catch (error) {
        console.error("Untimeout command failed:", error);
        return message.reply("I couldn't remove that timeout. Check my permissions and role hierarchy.");
      }
    }

    // ================= OWNER "SAY HI" COMMAND =================
    if (
      inTargetGuild &&
      message.author.id === message.guild.ownerId &&
      content.startsWith("mili say hi to ")
    ) {
      const targetName = message.content.trim().slice("mili say hi to ".length).trim();

      if (!targetName) {
        return message.reply("Who should I say hi to?");
      }

      return message.reply(`Hi ${targetName} !! wsp?`);
    }

    // ================= PERSONALITY REPLIES =================

    // Uriel's replies: only this exact Discord user ID, in the configured server.
    if (
      inTargetGuild &&
      message.author.id === URIEL_USER_ID &&
      (content === "mili" || content === "mils")
    ) {
      const replies = [
        "Hey uriel",
        "Wsp sam?",
        "What can i do for you?",
        "I'm Here Sam",
        "mmm?"
      ];

      return message.reply(replies[Math.floor(Math.random() * replies.length)]);
    }

    // Server owner's replies.
    if (
      inTargetGuild &&
      message.author.id === message.guild.ownerId &&
      (content === "mili" || content === "mils")
    ) {
      const replies = [
        "Yes Lily?",
        "I'm here Lily",
        "mm?",
        "Tell me Lil"
      ];

      return message.reply(replies[Math.floor(Math.random() * replies.length)]);
    }

    // ================= COOKIE SYSTEM =================
    const cookieMatches = content.match(/cookie/g);

    if (cookieMatches) {
      const amount = cookieMatches.length;

      user.cookies += amount;
      if (inTargetGuild) dailyStats.cookies += amount;
      saveUsers();
      if (inTargetGuild) saveDailyStats();

      await message.react("🍪");
      await message.reply(
        `🍪 you said "cookie" ${amount} time(s)\n📊 total: ${user.cookies}`
      );

      if (Math.random() < 0.01) {
        if (inTargetGuild) {
          dailyStats.goldenCookies += 1;
          saveDailyStats();
        }
        await message.reply("🌟 golden cookie found!");
      }
    }

    // ================= SLEEP REACTIONS =================
    const sleepTriggers = [
      "goodnight",
      "good night",
      "sleep",
      "sleeping",
      "sleep tight",
      "sleep well",
      "night"
    ];

    if (sleepTriggers.some(trigger => content.includes(trigger))) {
      const reactions = ["🌙", "😴"];
      await message.react(reactions[Math.floor(Math.random() * reactions.length)]);
    }
  } catch (error) {
    console.error("Error handling message:", error);
  }
});

// ================= SLASH COMMAND HANDLER =================
client.on("interactionCreate", async interaction => {
  try {
    if (!interaction.isChatInputCommand()) return;

    if (interaction.commandName === "cookies") {
      const user = getUser(interaction.user.id, interaction.user.username);

      return interaction.reply(
        `${interaction.user.username} has ${user.cookies} cookies`
      );
    }

    if (interaction.commandName === "cookietop") {
      const topUsers = Object.entries(users)
        .sort((a, b) => (Number(b[1].cookies) || 0) - (Number(a[1].cookies) || 0))
        .slice(0, 10);

      if (topUsers.length === 0) {
        return interaction.reply("No cookies have been collected yet!");
      }

      const leaderboard = topUsers
        .map(([userId, entry], index) =>
          `${index + 1}. ${entry.username || userId} — ${Number(entry.cookies) || 0}`
        )
        .join("\n");

      return interaction.reply(`Cookie Leaderboard\n\n${leaderboard}`);
    }
  } catch (error) {
    console.error("Slash command failed:", error);

    if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: "Something went wrong while running that command.",
        ephemeral: true
      }).catch(console.error);
    }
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
  } catch (error) {
    console.error("Could not register slash commands:", error);
  }

  // If the bot was offline across midnight, try to send the saved previous-day report.
  await checkForNewDay();
});

// Check frequently so a missed exact midnight tick cannot skip the report.
setInterval(() => {
  checkForNewDay().catch(console.error);
}, 30000);

// ================= ERROR HANDLING =================
client.on("error", console.error);
process.on("unhandledRejection", error => {
  console.error("Unhandled promise rejection:", error);
});

// ================= LOGIN =================
client.login(TOKEN).catch(error => {
  console.error("Discord login failed:", error);
  process.exit(1);
});
