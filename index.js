const express = require("express");
const fs = require("fs");
const path = require("path");
const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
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

const BOT_TIME_ZONE = process.env.BOT_TIME_ZONE || "Asia/Beirut";

const STAFF_ROLE_IDS = [
  "1434221318345064592"
];

const URIEL_USER_ID = "1564186908052033557";

if (!TOKEN) {
  console.error("TOKEN is missing from environment variables.");
  process.exit(1);
}

// ================= FILE STORAGE =================
const USERS_FILE = "./users.json";
const DAILY_FILE = "./daily_stats.json";

function readJsonFile(file, fallback) {
  try {
    if (!fs.existsSync(file)) {
      fs.writeFileSync(file, JSON.stringify(fallback, null, 2));
      return fallback;
    }

    const value = JSON.parse(fs.readFileSync(file, "utf8"));

    return value && typeof value === "object"
      ? value
      : fallback;

  } catch (error) {
    console.error(`Could not read ${file}:`, error);

    throw new Error(
      `${file} is invalid. Restore or fix it before starting Mili.`
    );
  }
}

function writeJsonFile(file, data) {
  const temp = `${file}.tmp`;

  fs.writeFileSync(
    temp,
    JSON.stringify(data, null, 2)
  );

  fs.renameSync(temp, file);
}

let users = readJsonFile(USERS_FILE, {});

function saveUsers() {
  writeJsonFile(USERS_FILE, users);
}

// ================= DATE / DAILY STATS =================
function dateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: BOT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);

  const values = {};

  for (const part of parts) {
    if (part.type !== "literal") {
      values[part.type] = part.value;
    }
  }

  return `${values.year}-${values.month}-${values.day}`;
}

function emptyDaily(date) {
  return {
    date,
    joined: [],
    left: [],
    cookies: 0,
    goldenCookies: 0,
    messages: {}
  };
}

let dailyStats = readJsonFile(
  DAILY_FILE,
  emptyDaily(dateKey())
);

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

function saveDaily() {
  writeJsonFile(DAILY_FILE, dailyStats);
}

// ================= PET CATALOG =================
// Format:
// Name, Location, Rarity, Attack, Defense, Health

const PETS = [
  // ENCHANTED FOREST
  ["Forest Bunny", "Enchanted Forest", "Common", 10, 8, 15],
  ["Mushroom Sprite", "Enchanted Forest", "Uncommon", 14, 12, 18],
  ["Fox Cub", "Enchanted Forest", "Rare", 18, 15, 22],
  ["Owlet", "Enchanted Forest", "Epic", 22, 20, 26],
  ["Deerling", "Enchanted Forest", "Legendary", 26, 24, 30],
  ["Squirrel Buddy", "Enchanted Forest", "Common", 10, 8, 15],
  ["Fairy Fox", "Enchanted Forest", "Uncommon", 16, 14, 20],
  ["Starry Cat", "Enchanted Forest", "Epic", 22, 20, 26],

  // CRYSTAL CAVE
  ["Crystal Slime", "Crystal Cave", "Common", 8, 6, 14],
  ["Gemstone Mouse", "Crystal Cave", "Uncommon", 12, 10, 16],
  ["Crystal Kitten", "Crystal Cave", "Rare", 16, 14, 20],
  ["Moonstone Dragon", "Crystal Cave", "Epic", 20, 18, 24],
  ["Amethyst Golem", "Crystal Cave", "Legendary", 28, 24, 32],
  ["Crystal Fox", "Crystal Cave", "Common", 10, 8, 16],
  ["Starlight Deer", "Crystal Cave", "Uncommon", 14, 12, 18],
  ["Ice Crystal Owl", "Crystal Cave", "Epic", 18, 16, 22],

  // SUGAR BEACH
  ["Sea Turtle", "Sugar Beach", "Common", 10, 8, 14],
  ["Jellyfish Friend", "Sugar Beach", "Uncommon", 12, 10, 16],
  ["Sand Crab", "Sugar Beach", "Rare", 16, 14, 20],
  ["Mermaid Cat", "Sugar Beach", "Epic", 20, 18, 24],
  ["Pearl Whale", "Sugar Beach", "Legendary", 26, 24, 30],
  ["Seashell Bunny", "Sugar Beach", "Common", 10, 8, 16],
  ["Starfish Fox", "Sugar Beach", "Uncommon", 14, 12, 18],
  ["Ocean Spirit", "Sugar Beach", "Epic", 18, 16, 22],

  // MOONLIGHT GARDEN
  ["Moonlight Bunny", "Moonlight Garden", "Common", 10, 8, 14],
  ["Dream Fox", "Moonlight Garden", "Uncommon", 12, 10, 16],
  ["Lunar Kitten", "Moonlight Garden", "Rare", 16, 14, 20],
  ["Starry Deer", "Moonlight Garden", "Epic", 20, 18, 24],
  ["Moonflower Dragon", "Moonlight Garden", "Legendary", 26, 24, 30],
  ["Glow Shroom", "Moonlight Garden", "Common", 10, 8, 16],
  ["Butterfly Spirit", "Moonlight Garden", "Uncommon", 14, 12, 18],
  ["Moon Spirit", "Moonlight Garden", "Epic", 18, 16, 22]

].map(([name, location, rarity, attack, defense, health]) => ({
  name,
  location,
  rarity,
  attack,
  defense,
  health
}));

// ================= LOCATIONS =================
const LOCATIONS = [
  {
    name: "Enchanted Forest",
    level: 1,
    image: "enchanted_forest.png"
  },
  {
    name: "Crystal Cave",
    level: 5,
    image: "crystal_cave.png"
  },
  {
    name: "Sugar Beach",
    level: 10,
    image: "sugar_beach.png"
  },
  {
    name: "Moonlight Garden",
    level: 20,
    image: "moonlight_garden.png"
  }
];

// ================= SHOP =================
const SHOP = {
  "cookie biscuit": {
    price: 40,
    type: "food",
    xp: 15,
    label: "Cookie Biscuit"
  },

  "berry cupcake": {
    price: 90,
    type: "food",
    xp: 35,
    label: "Berry Cupcake"
  },

  "paw treat": {
    price: 160,
    type: "food",
    xp: 70,
    label: "Paw Treat"
  },

  "health potion": {
    price: 100,
    type: "battle",
    effect: "health",
    label: "Health Potion"
  },

  "defense potion": {
    price: 100,
    type: "battle",
    effect: "defense",
    label: "Defense Potion"
  },

  "attack potion": {
    price: 100,
    type: "battle",
    effect: "attack",
    label: "Attack Potion"
  },

  "friendship bond": {
    price: 500,
    type: "bond",
    daily: 10,
    label: "Friendship Bond"
  },

  "family bond": {
    price: 1500,
    type: "bond",
    daily: 25,
    label: "Family Bond"
  },

  "marriage bond": {
    price: 3500,
    type: "bond",
    daily: 50,
    label: "Marriage Bond"
  }
};

// ================= CHESTS =================
const CHESTS = {
  common: {
    cookies: [25, 60],
    xp: [20, 45]
  },

  rare: {
    cookies: [70, 140],
    xp: [50, 90]
  },

  legendary: {
    cookies: [150, 300],
    xp: [100, 180]
  }
};

// ================= USER HELPERS =================
function ensureUser(id, username) {
  if (!users[id] || typeof users[id] !== "object") {
    users[id] = {
      username,
      cookies: 0
    };
  }

  const u = users[id];

  u.username = username || u.username || "Unknown";

  u.cookies = Number.isFinite(Number(u.cookies))
    ? Number(u.cookies)
    : 0;

  u.lifetimeCookies = Number(u.lifetimeCookies) || 0;

  u.level = Math.max(1, Number(u.level) || 1);
  u.xp = Math.max(0, Number(u.xp) || 0);

  u.pets = Array.isArray(u.pets) ? u.pets : [];

  u.inventory =
    u.inventory && typeof u.inventory === "object"
      ? u.inventory
      : {};

  u.selectedPet = u.selectedPet || null;
  u.bond = u.bond || null;

  u.acceptedTerms = Boolean(u.acceptedTerms);

  u.stats = u.stats || {};

  for (const key of [
    "battleWins",
    "battleLosses",
    "finds",
    "messages",
    "questsDone"
  ]) {
    u.stats[key] = Number(u.stats[key]) || 0;
  }

  return u;
}

function addCookies(u, amount) {
  const n = Math.max(0, Math.floor(amount));

  u.cookies += n;
  u.lifetimeCookies += n;

  dailyStats.cookies += n;
  saveDaily();

  return n;
}

function spendCookies(u, amount) {
  if (u.cookies < amount) return false;

  u.cookies -= amount;

  return true;
}

function addXP(u, amount) {
  u.xp += amount;

  let levels = 0;

  while (u.level < 100 && u.xp >= u.level * 100) {
    u.xp -= u.level * 100;
    u.level++;
    levels++;
  }

  return levels;
}

// ================= PET HELPERS =================
function ownedPet(u, name) {
  return u.pets.find(
    p => p.name.toLowerCase() === name.toLowerCase()
  );
}

function petImage(name) {
  return path.join(
     __dirname,
    "assets",
    "pets",
    `${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.png`
  );
}

function asset(file) {
  const p = path.join(__dirname, "assets", file);
  const exists = fs.existsSync(p);

  console.log(
    `[ASSET CHECK] ${p} => ${exists ? "FOUND" : "MISSING"}`
  );

  return exists ? p : null;
}

function addPet(u, pet) {
  if (ownedPet(u, pet.name)) {
    const old = ownedPet(u, pet.name);

    petLevel(old, 30);

    return false;
  }

  u.pets.push({
    ...pet,
    xp: 0,
    level: 1
  });

  if (!u.selectedPet) {
    u.selectedPet = pet.name;
  }

  return true;
}

function petStats(p) {
  const level = Math.max(1, Number(p.level) || 1);

  return {
    attack: p.attack + (level - 1),
    defense: p.defense + (level - 1),
    health: p.health + 2 * (level - 1)
  };
}

function petLevel(p, amount) {
  p.xp = (Number(p.xp) || 0) + amount;

  let ups = 0;

  while (
    (p.level || 1) < 20 &&
    p.xp >= 100 + 25 * ((p.level || 1) - 1)
  ) {
    p.xp -= 100 + 25 * ((p.level || 1) - 1);
    p.level = (p.level || 1) + 1;
    ups++;
  }

  return ups;
}

function activePet(u) {
  return (
    u.pets.find(p => p.name === u.selectedPet) ||
    u.pets[0] ||
    null
  );
}

// ================= GENERAL HELPERS =================
function fmt(n) {
  return Math.floor(Number(n) || 0).toLocaleString("en-US");
}

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function hasItem(u, key, count = 1) {
  return (Number(u.inventory[key]) || 0) >= count;
}

function giveItem(u, key, count = 1) {
  u.inventory[key] = (Number(u.inventory[key]) || 0) + count;
}

function takeItem(u, key, count = 1) {
  if (!hasItem(u, key, count)) return false;

  u.inventory[key] -= count;

  if (!u.inventory[key]) {
    delete u.inventory[key];
  }

  return true;
}

function locationUnlocked(u, loc) {
  return u.level >= loc.level;
}

function xpBar(u) {
  return `${u.xp}/${u.level * 100} XP`;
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

function isStaffOrOwner(member) {
  return Boolean(
    member &&
    (
      member.id === member.guild.ownerId ||
      member.roles.cache.some(role => STAFF_ROLE_IDS.includes(role.id))
    )
  );
}

function isTargetGuild(message) {
  return Boolean(
    message.guild &&
    message.guild.id === GUILD_ID
  );
}

// ================= EMBEDS =================
function embed(title, description) {
  return new EmbedBuilder()
    .setColor(0xF4C9A8)
    .setTitle(title)
    .setDescription(description)
    .setFooter({ text: "Mili • Cookie Kingdom" })
    .setTimestamp();
}

function termsMessage() {
  return embed(
    "Mili's Cookie Kingdom — Terms",
    "By accepting, you agree to use the game respectfully. Cookie balances, pets, items, bonds, quests and battle results are game data. Do not exploit bugs or harass other members. PvP battles require both players to agree. Staff moderation rules still apply. You can stop playing at any time.\n\nPress **Accept** to unlock the game or **Decline** to keep game commands locked."
  );
}

function termsRow() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("mili_terms_accept")
      .setLabel("Accept")
      .setStyle(ButtonStyle.Success),

    new ButtonBuilder()
      .setCustomId("mili_terms_decline")
      .setLabel("Decline")
      .setStyle(ButtonStyle.Secondary)
  );
}

// ================= DAILY REPORT =================
async function sendDailyReportFor(stats) {
  const guild = await client.guilds.fetch(GUILD_ID);

  const channel = await guild.channels.fetch(
    REPORT_CHANNEL_ID
  );

  if (!channel || !channel.isTextBased() || !channel.send) {
    throw new Error(
      "Daily report channel missing or not text-based."
    );
  }

  let mostActive = "none";
  let highest = 0;

  for (const [id, entry] of Object.entries(stats.messages || {})) {
    const count = Number(entry.count) || 0;

    if (count > highest) {
      highest = count;
      mostActive = entry.username || id;
    }
  }

  const report = [
    `Daily Server Report — ${stats.date}`,
    "",
    `Joined: ${stats.joined.length}`,
    stats.joined.length
      ? stats.joined.map(name => `- ${name}`).join("\n")
      : "none",
    "",
    `Left: ${stats.left.length}`,
    stats.left.length
      ? stats.left.map(name => `- ${name}`).join("\n")
      : "none",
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

  const today = dateKey();

  if (dailyStats.date === today) return;

  rolloverInProgress = true;

  try {
    await sendDailyReportFor(dailyStats);

    dailyStats = emptyDaily(today);

    saveDaily();

    console.log(`Daily report sent for ${today}.`);

  } catch (error) {
    console.error(
      "Daily report rollover failed:",
      error
    );

  } finally {
    rolloverInProgress = false;
  }
}

// ================= MEMBER JOIN / LEAVE =================
client.on("guildMemberAdd", async member => {
  if (member.guild.id !== GUILD_ID) return;

  dailyStats.joined.push(member.user.username);

  saveDaily();

  const FOUR_DAYS_MS = 4 * 24 * 60 * 60 * 1000;

  const accountAgeMs =
    Date.now() - member.user.createdTimestamp;

  if (accountAgeMs >= 0 && accountAgeMs < FOUR_DAYS_MS) {
    try {
      const channel = await member.guild.channels.fetch(
        REPORT_CHANNEL_ID
      );

      if (!channel || !channel.isTextBased()) {
        throw new Error(
          "Daily report channel is missing or is not a text channel."
        );
      }

      const accountAgeDays =
        accountAgeMs / (24 * 60 * 60 * 1000);

      await channel.send(
        `⚠️ **New account alert**\n` +
        `A member with a Discord account younger than 4 days just joined.\n` +
        `User: <@${member.id}> (${member.user.username})\n` +
        `User ID: ${member.id}\n` +
        `Account age: ${accountAgeDays.toFixed(2)} days`
      );

    } catch (error) {
      console.error(
        "Could not send the new-account alert:",
        error
      );
    }
  }
});

client.on("guildMemberRemove", member => {
  if (member.guild.id !== GUILD_ID) return;

  dailyStats.left.push(member.user.username);

  saveDaily();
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
        "> Staff will be with you shortly but for now ᴘʟᴇᴀꜱᴇ ꜰɪʟʟ ᴏᴜᴛ ᴛʜɪꜱ ꜰᴏʀᴍ\n" +
        "https://forms.gle/YKp9oRNRtTNdjRkW7"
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
    console.error(
      "New-channel auto message failed:",
      error
    );
  }
});

// ================= PET DISPLAY =================
async function sendPet(channel, pet, extra = "") {
  const file = petImage(pet.name);

  const e = embed(
    `🐾 ${pet.name}`,
    `${pet.rarity} • ${pet.location}\n` +
    `⚔️ Attack: ${pet.attack} | ` +
    `🛡️ Defense: ${pet.defense} | ` +
    `❤️ Health: ${pet.health}` +
    (extra ? `\n${extra}` : "")
  );

  if (fs.existsSync(file)) {
    e.setThumbnail(
      `attachment://${path.basename(file)}`
    );

    await channel.send({
      embeds: [e],
      files: [file]
    });

  } else {
    await channel.send({
      embeds: [e]
    });
  }
}

// ================= BATTLE / FIND STATE =================
const pendingBattles = new Map();
const findCooldown = new Map();
const pvpDaily = new Map();
const giftDaily = new Map();
const bondOffers = new Map();
const findRuns = new Set();

function dailyCounter(map, key) {
  const today = dateKey();

  const old = map.get(key);

  if (!old || old.date !== today) {
    map.set(key, {
      date: today,
      count: 0
    });
  }

  return map.get(key);
}

// ================= COOKIE FIND =================
async function startFind(message, user, args) {
  const mode = (args[0] || "").toLowerCase();

  const locationText = args.slice(1).join(" ");

  if (!["short", "long"].includes(mode)) {
    return message.reply(
      "Usage: `M cookie find short Enchanted Forest` or `M cookie find long Crystal Cave`."
    );
  }

  const location = LOCATIONS.find(
    loc => loc.name.toLowerCase() === locationText.toLowerCase()
  );

  if (!location) {
    return message.reply(
      `Choose a location: ${LOCATIONS.map(loc => `${loc.name} (level ${loc.level})`).join(", ")}.`
    );
  }

  if (!locationUnlocked(user, location)) {
    return message.reply(
      `🔒 ${location.name} unlocks at member level ${location.level}. You are level ${user.level}.`
    );
  }

  const key = message.author.id;

  const last = findCooldown.get(key) || 0;

  if (Date.now() - last < 10000) {
    return message.reply(
      `Wait ${Math.ceil((10000 - (Date.now() - last)) / 1000)} seconds before exploring again.`
    );
  }

  const cost = mode === "short" ? 30 : 75;

  if (!spendCookies(user, cost)) {
    return message.reply(
      `You need ${cost} cookies for this exploration.`
    );
  }

  findCooldown.set(key, Date.now());

  saveUsers();

  const seconds = mode === "short"
    ? rand(30, 90)
    : rand(180, 300);

  const xp = mode === "short" ? 10 : 20;

  await message.reply(
    `🧭 Your ${mode} exploration in **${location.name}** has begun! It will take about ${seconds} seconds. Cost: ${cost} cookies.`
  );

  const runKey = `${key}:${Date.now()}`;

  findRuns.add(runKey);

  setTimeout(async () => {
    try {
      if (!findRuns.has(runKey)) return;

      findRuns.delete(runKey);

      const current = ensureUser(
        key,
        message.author.username
      );

      addXP(current, xp);

      current.stats.finds++;

      if (current.quest?.date === dateKey()) {
        current.quest.find =
          (Number(current.quest.find) || 0) + 1;
      }

      let result =
        "You explored carefully, but found nothing this time.";

      const petChance = mode === "short" ? 0.13 : 0.24;
      const chestChance = mode === "short" ? 0.08 : 0.18;

      const roll = Math.random();

      if (roll < petChance) {
        const available = PETS.filter(
          pet => pet.location === location.name
        );

        if (available.length) {
          const pet = pick(available);

          if (addPet(current, pet)) {
            result =
              `🎉 You discovered a new pet: **${pet.name}**!`;
          } else {
            result =
              `✨ Duplicate pet! ${pet.name} gained 30 Pet XP.`;
          }

          await sendPet(message.channel, pet, result);

        } else {
          result =
            "You found a familiar pet trail, but you already own every pet from this location.";
        }

      } else if (roll < petChance + chestChance) {
        const tier = pick([
          "common",
          "common",
          "rare",
          "legendary"
        ]);

        giveItem(current, `${tier} chest`);

        result =
          `🎁 You found a **${tier} chest**! Check M inv.`;

      } else if (roll < petChance + chestChance + 0.55) {
        const cookies = rand(
          mode === "short" ? 12 : 35,
          mode === "short" ? 32 : 85
        );

        addCookies(current, cookies);

        result =
          `🍪 You found **${cookies} cookies**!`;
      }

      saveUsers();

      await message.channel.send({
        content:
          `🧭 **Exploration complete!** <@${key}>\n` +
          `${result}\n` +
          `✨ +${xp} XP`
      });

    } catch (error) {
      console.error(
        "Cookie Find completion failed:",
        error
      );
    }

  }, seconds * 1000);
}

// ================= COOKIE BATTLES =================
async function battleResult(
  channel,
  a,
  b,
  difficulty,
  mode = "system",
  wager = 0
) {
  const petA = activePet(a);

  const baseA = petA
    ? petStats(petA)
    : null;

  const petB = mode === "system"
    ? {
        name: "Cookie Guardian",
        attack: baseA ? baseA.attack : 18,
        defense: baseA ? baseA.defense : 15,
        health: baseA ? baseA.health : 24
      }
    : activePet(b);

  if (!petA || !petB) {
    return channel.send(
      "Both sides need a selected pet to battle."
    );
  }

  const statsA = petStats(petA);

  const statsB = mode === "system"
    ? {
        attack: Math.max(1, Math.round(petB.attack * difficulty.mult)),
        defense: Math.max(1, Math.round(petB.defense * difficulty.mult)),
        health: Math.max(1, Math.round(petB.health * difficulty.mult))
      }
    : petStats(petB);

  const participants = [
    [a, statsA],
    ...(mode !== "system" ? [[b, statsB]] : [])
  ];

  for (const [owner, stats] of participants) {
    if (owner._battleBoost) {
      stats.attack += owner._battleBoost.attack || 0;
      stats.defense += owner._battleBoost.defense || 0;
      stats.health += owner._battleBoost.health || 0;

      delete owner._battleBoost;
    }
  }

  let hpA = statsA.health;
  let hpB = statsB.health;

  let turn = 0;

  while (hpA > 0 && hpB > 0 && turn < 100) {
    hpB -= Math.max(
      1,
      statsA.attack - Math.floor(statsB.defense / 2)
    );

    if (hpB <= 0) break;

    hpA -= Math.max(
      1,
      statsB.attack - Math.floor(statsA.defense / 2)
    );

    turn++;
  }

  const playerAWins = hpA > 0;

  petLevel(petA, playerAWins ? 25 : 12);

  if (mode !== "system") {
    petLevel(petB, playerAWins ? 12 : 25);
  }

  if (mode === "system") {
    if (playerAWins) {
      addCookies(a, difficulty.reward);

      a.stats.battleWins++;

      if (a.quest?.date === dateKey()) {
        a.quest.battles =
          (Number(a.quest.battles) || 0) + 1;
      }

      if (Math.random() < 0.15) {
        giveItem(
          a,
          pick([
            "health potion",
            "defense potion",
            "attack potion"
          ])
        );
      }

    } else {
      a.stats.battleLosses++;

      if (difficulty.penalty) {
        a.cookies = Math.max(
          0,
          a.cookies - difficulty.penalty
        );
      }
    }

  } else {
    const winner = playerAWins ? a : b;
    const loser = playerAWins ? b : a;

    winner.stats.battleWins++;
    loser.stats.battleLosses++;

    if (winner.quest?.date === dateKey()) {
      winner.quest.battles =
        (Number(winner.quest.battles) || 0) + 1;
    }

    if (wager > 0) {
      loser.cookies = Math.max(
        0,
        loser.cookies - wager
      );

      addCookies(winner, wager);
    }
  }

  saveUsers();

  const outcome = playerAWins
    ? `🏆 **${a.username} wins!**`
    : `🏆 **${b?.username || "Cookie Guardian"} wins!**`;

  await channel.send({
    embeds: [
      embed(
        "⚔️ Cookie Battle",
        `${petA.name} vs ${petB.name}\n` +
        `${outcome}\n` +
        `❤️ ${petA.name}: ${Math.max(0, hpA)} HP left\n` +
        `❤️ ${petB.name}: ${Math.max(0, hpB)} HP left\n` +
        `✨ Pet XP awarded to the participants.` +
        (
          mode === "system"
            ? `\n🍪 Win reward: ${difficulty.reward} cookies` +
              (
                difficulty.penalty
                  ? ` • Hard loss penalty: ${difficulty.penalty}`
                  : ""
              )
            : wager
              ? `\n🍪 Wager: ${wager} cookies`
              : ""
        )
      )
    ]
  });
}

// ================= COMMAND HANDLER =================
client.on("messageCreate", async message => {
  try {
    if (message.author.bot) return;

    const raw = message.content.trim();
    const lower = raw.toLowerCase();

    const inGuild = isTargetGuild(message);

    if (inGuild) {
      const old = dailyStats.messages[message.author.id];

      dailyStats.messages[message.author.id] = {
        username: message.author.username,
        count: (Number(old?.count) || 0) + 1
      };

      saveDaily();
    }

    const user = ensureUser(
      message.author.id,
      message.author.username
    );
// Initialize daily quests automatically
const today = dateKey();

if (!user.quest || user.quest.date !== today) {
  user.quest = {
    date: today,
    find: 0,
    battles: 0,
    messages: 0,
    claimed: []
  };
}

user.quest.claimed = Array.isArray(user.quest.claimed)
  ? user.quest.claimed
  : [];
    
    if (inGuild) {
      user.stats.messages =
        (Number(user.stats.messages) || 0) + 1;

      if (user.quest?.date === dateKey()) {
        user.quest.messages =
          (Number(user.quest.messages) || 0) + 1;
      }

      saveUsers();
    }

    // ================= MODERATION =================
    // These commands remain usable even if game terms are not accepted.

    if (
      inGuild &&
      /^(?:m|mili)\s+ban\b/i.test(raw)
    ) {
      if (!isStaffOrOwner(message.member)) {
        return message.reply(
          "Only staff or the server owner can use this command."
        );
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
        return message.reply(
          "I cannot ban that member. Check my Ban Members permission and role position."
        );
      }

      const reason = raw
        .replace(/^(?:m|mili)\s+ban\b/i, "")
        .replace(/<@!?\d+>/, "")
        .trim() || `Banned by ${message.author.tag}`;

      try {
        await target.ban({ reason });

        return message.reply(
          `${target.user.tag} banned.`
        );

      } catch (error) {
        console.error("Ban command failed:", error);

        return message.reply(
          "I couldn't ban that member. Check my permissions and role hierarchy."
        );
      }
    }

    if (
      inGuild &&
      /^(?:m|mili)\s+timeout\b/i.test(raw)
    ) {
      if (!isStaffOrOwner(message.member)) {
        return message.reply(
          "Only staff or the server owner can use this command."
        );
      }

      const target = message.mentions.members.first();

      const match = raw.match(
        /^(?:m|mili)\s+timeout\s+<@!?\d+>\s+(\d+)\s*$/i
      );

      const minutes = match ? Number(match[1]) : NaN;

      if (
        !target ||
        !Number.isInteger(minutes) ||
        minutes < 1 ||
        minutes > 40320
      ) {
        return message.reply(
          "Usage: M timeout @user minutes (1–40320 minutes)."
        );
      }

      if (!target.moderatable) {
        return message.reply(
          "I cannot timeout that member. Check my Moderate Members permission and role position."
        );
      }

      try {
        await target.timeout(
          minutes * 60000,
          `Timed out by ${message.author.tag}`
        );

        return message.reply(
          `Enjoy your timeout ${target} for ${minutes} minutes.`
        );

      } catch (error) {
        console.error("Timeout command failed:", error);

        return message.reply(
          "I couldn't timeout that member. Check permissions and role hierarchy."
        );
      }
    }

    if (
      inGuild &&
      /^(?:m|mili)\s+untimeout\b/i.test(raw)
    ) {
      if (!isStaffOrOwner(message.member)) {
        return message.reply(
          "Only staff or the server owner can use this command."
        );
      }

      const target = message.mentions.members.first();

      if (!target) {
        return message.reply("Usage: M untimeout @user");
      }

      if (!target.moderatable) {
        return message.reply(
          "I cannot remove that timeout. Check permissions and role position."
        );
      }

      try {
        await target.timeout(
          null,
          `Timeout removed by ${message.author.tag}`
        );

        return message.reply(
          `Timeout removed for ${target}.`
        );

      } catch (error) {
        console.error("Untimeout command failed:", error);

        return message.reply(
          "I couldn't remove that timeout."
        );
      }
    }

    // ================= OWNER SAY HI =================
    if (
      inGuild &&
      message.author.id === message.guild.ownerId &&
      /^m(?:ili)?\s+say hi to /i.test(raw)
    ) {
      const targetName = raw
        .replace(/^m(?:ili)?\s+say hi to /i, "")
        .trim();

      return message.reply(
        targetName
          ? `Hi ${targetName} !! wsp?`
          : "Who should I say hi to?"
      );
    }

    // ================= PERSONALITY REPLIES =================
    if (
      inGuild &&
      message.author.id === URIEL_USER_ID &&
      (lower === "mili" || lower === "mils")
    ) {
      return message.reply(
        pick([
          "Hey uriel",
          "Wspp sam?",
          "What can i do for you?",
          "I'm Here Sam"
        ])
      );
    }

    if (
      inGuild &&
      message.author.id === message.guild.ownerId &&
      (lower === "mili" || lower === "mils")
    ) {
      return message.reply(
        pick([
          "Yes Lily?",
          "I'm here Lily",
          "mm?"
        ])
      );
    }

    if (!inGuild) return;

    // ================= PREFIX COMMANDS =================
    const match = raw.match(
      /^(?:m|mili)\s+([\s\S]+)$/i
    );

    if (!match) {
      const sleepTriggers = [
        "goodnight",
        "good night",
        "sleep",
        "sleeping",
        "sleep tight",
        "sleep well",
        "night"
      ];

      if (sleepTriggers.some(t => lower.includes(t))) {
        await message.react(pick(["🌙", "😴"]));
      }

      return;
    }

       const command = match[1].trim();

    const parts = command.split(/\s+/);

    let head = (parts.shift() || "").toLowerCase();

    // ================= SHORT GAME COMMANDS =================

    // Short location codes for Cookie Find
    if (head === "find") {
      const locations = {
        ef: "Enchanted Forest",
        cc: "Crystal Cave",
        sb: "Sugar Beach",
        mg: "Moonlight Garden"
      };

      if (parts[1]) {
        const code = parts[1].toLowerCase();

        if (locations[code]) {
          parts[1] = locations[code];
        }
      }

      head = "cookie";
      parts.unshift("find");
    }

    // Short gambling commands
    if (["flip", "slots", "dice"].includes(head)) {
      const game = head;

      head = "cookie";
      parts.unshift(game);

      // h = heads, t = tails
      if (game === "flip" && parts[2]) {
        const choice = parts[2].toLowerCase();

        if (choice === "h") parts[2] = "heads";
        if (choice === "t") parts[2] = "tails";
      }
    }

    // Short chest commands
    if (
      head === "open" &&
      ["common", "rare", "legendary"].includes(
        (parts[0] || "").toLowerCase()
      )
    ) {
      parts.unshift("chest");
    }

    // Food-first feeding command:
    // M feed Cookie Biscuit Forest Bunny
    if (head === "feed") {
      const feedText = parts.join(" ");

      const foodNames = Object.keys(SHOP)
        .filter(name => SHOP[name].type === "food")
        .sort((a, b) => b.length - a.length);

      const food = foodNames.find(name =>
        feedText.toLowerCase().startsWith(name + " ")
      );

      if (food) {
        const petName = feedText
          .slice(food.length)
          .trim();

        if (petName) {
          parts.splice(
            0,
            parts.length,
            petName,
            "with",
            food
          );
        }
      }
    }

    // ================= END SHORT GAME COMMANDS =================
    // ================= OWNER COOKIE GRANT =================
    if (head === "add" && parts[0]?.toLowerCase() === "cookies") {
      if (message.author.id !== message.guild.ownerId) {
        return message.reply("Only the server owner can use this command.");
      }

      const amount = Number(parts[1]);

      if (!Number.isSafeInteger(amount) || amount < 1) {
        return message.reply("Usage: M add cookies 5000000");
      }

      addCookies(user, amount);
      saveUsers();

      return message.reply(
        `🍪 Added **${fmt(amount)} cookies** to your wallet! Your new balance is **${fmt(user.cookies)} cookies**.`
      );
    }


    // ================= TERMS =================
    if (head === "terms") {
      return message.reply({
        embeds: [termsMessage()],
        components: [termsRow()]
      });
    }

    if (!user.acceptedTerms) {
      return message.reply(
        "🔒 Please read and accept Mili's game terms first: type `M terms`."
      );
    }

    // ================= HELP =================
    if (head === "help") {
      return message.reply({
        embeds: [
          embed(
            "🍪 Mili Commands",
            "**Wallet & progress**\n" +
            "`M cookie` • `M daily` • `M profile` • `M leaderboard` • `M inv` • `M help`\n\n" +

            "**Economy**\n" +
            "`M give cookie @user amount` • `M shop` • `M buy item name` • `M cookie stock`\n\n" +

            "**Exploration & pets**\n" +
            "`M find short EF` • `M find long EF` • `M pets` • `M locations` • `M select Pet Name` • `M feed Food Name Pet Name`\n\n" +
           
            "**Battles**\n" +
            "`M battle` • `M battle easy|medium|hard` • `M battle @user [wager]` • `M battle accept` • `M battle decline` • `M battle use Health|Defense|Attack Potion`\n\n" +

            "**Other games**\n" +
            "`M flip amount h|t` • `M dice amount number` • `M slots amount`\n\n" +

            "**Bonds & rewards**\n" +
            "`M bond offer @user friendship|family|marriage` • `M bond accept` • `M bond decline` • `M bond end` • `M bond claim` • `M quest` • `M quest claim find|battles|messages` • `M achievements`\n\n" +

            "**Chests**\n" +
            "`M open common` • `M open rare` • `M open legendary`"
          )
        ]
      });
    }

    // ================= COOKIE WALLET =================
    if (head === "cookie" && parts.length === 0) {
      return message.reply({
        embeds: [
          embed(
            "🍪 Cookie Wallet",
            `Spendable: **${fmt(user.cookies)} cookies**\n` +
            `Lifetime earned: **${fmt(user.lifetimeCookies)} cookies**`
          )
        ]
      });
    }

    // ================= DAILY REWARD =================
    if (head === "daily") {
      if (user.lastDaily === dateKey()) {
        return message.reply(
          "You already claimed your daily cookies. Come back tomorrow!"
        );
      }

      const amount = 25 + 5 * (user.level - 1);

      addCookies(user, amount);

      user.lastDaily = dateKey();

      saveUsers();

      return message.reply(
        `🌞 Daily reward: **${amount} cookies**! (25 base + 5 per level)`
      );
    }

    // ================= PROFILE =================
    if (head === "profile") {
      const e = embed(
        `${message.author.username}'s Profile`,
        `🍪 Wallet: **${fmt(user.cookies)}** (lifetime ${fmt(user.lifetimeCookies)})\n` +
        `⭐ Level: **${user.level}** — ${xpBar(user)}\n` +
        `🐾 Pets: **${user.pets.length}/${PETS.length}**\n` +
        `Selected pet: **${activePet(user)?.name || "None"}**\n` +
        `🤝 Bond: **${user.bond ? `${user.bond.type} with <@${user.bond.partnerId}>` : "None"}**\n` +
        `⚔️ Battle wins: **${user.stats.battleWins}**`
      );

      return message.reply({
        embeds: [e]
      });
    }

    // ================= LEADERBOARD =================
    if (head === "leaderboard") {
      const sort = key =>
        Object.entries(users)
          .sort((a, b) => Number(b[1][key] || 0) - Number(a[1][key] || 0))
          .slice(0, 10);

      const lines = (arr, key) =>
        arr.map(([id, u], i) =>
          `${i + 1}. **${u.username || id}** — ${fmt(key(u))}`
        ).join("\n") || "No players yet.";

      return message.reply({
        embeds: [
          embed(
            "🏆 Mili Leaderboards",
            `**Richest**\n${lines(sort("cookies"), u => u.cookies)}\n\n` +
            `**Highest Level**\n${lines(sort("level"), u => u.level)}\n\n` +
            `**Most Pets**\n${lines(
              Object.entries(users)
                .sort((a, b) =>
                  (b[1].pets || []).length - (a[1].pets || []).length
                )
                .slice(0, 10),
              u => (u.pets || []).length
            )}`
          )
        ]
      });
    }

    // ================= INVENTORY =================
    if (
      head === "inv" ||
      head === "bag" ||
      head === "inventory"
    ) {
      const inv = Object.entries(user.inventory)
        .filter(([, n]) => Number(n) > 0)
        .map(([key, n]) => `• ${key}: **${n}**`)
        .join("\n") || "Empty";

      const pets = user.pets
        .map(p => `${p.name} (${p.rarity}) Lv.${p.level || 1}`)
        .join("\n") || "No pets yet";

      return message.reply({
        embeds: [
          embed(
            "🎒 Inventory",
            `**Items**\n${inv}\n\n` +
            `**Pets**\n${pets}\n\n` +
            `**Bond**\n${user.bond ? `${user.bond.type} with <@${user.bond.partnerId}>` : "None"}`
          )
        ]
      });
    }

    // ================= GIVE COOKIES =================
    if (head === "give") {
      if ((parts[0] || "").toLowerCase() !== "cookie") {
        return message.reply(
          "Usage: M give cookie @user amount"
        );
      }

      const target = message.mentions.users.first();

      const amount = Number(
        parts.find(x => /^\d+$/.test(x))
      );

      if (
        !target ||
        !Number.isInteger(amount) ||
        amount < 1
      ) {
        return message.reply(
          "Usage: M give cookie @user amount"
        );
      }

      if (target.id === message.author.id) {
        return message.reply(
          "You cannot give cookies to yourself."
        );
      }

      if (!spendCookies(user, amount)) {
        return message.reply(
          "You don't have enough cookies."
        );
      }

      const counter = dailyCounter(
        giftDaily,
        message.author.id
      );

      if (counter.count + amount > 1000) {
        user.cookies += amount;

        return message.reply(
          `Your daily gift limit is 1,000 cookies. You have ${1000 - counter.count} left to gift today.`
        );
      }

      const receiver = ensureUser(
        target.id,
        target.username
      );

      addCookies(receiver, amount);

      counter.count += amount;

      saveUsers();

      return message.reply(
        `🎁 You gave <@${target.id}> **${amount} cookies**.`
      );
    }

    // ================= COOKIE STOCK =================
    if (
      head === "cookie" &&
      parts[0]?.toLowerCase() === "stock"
    ) {
      return message.reply({
        embeds: [
          embed(
            "🍪 Cookie Stock",
            `Cookies in your wallet: **${fmt(user.cookies)}**\n` +
            `Lifetime cookies earned: **${fmt(user.lifetimeCookies)}**\n` +
            `Daily server cookies: **${fmt(dailyStats.cookies)}**`
          )
        ]
      });
    }

    // ================= SHOP =================
    if (head === "shop") {
      const rows = Object.values(SHOP)
        .map(item => `• **${item.label}** — ${item.price} cookies`)
        .join("\n");

      return message.reply({
        embeds: [
          embed(
            "🛍️ Mili's Shop",
            `${rows}\n\nChests are exploration rewards and cannot be bought.`
          )
        ]
      });
    }

    // ================= BUY =================
   if (head === "buy") {
  const name = parts.join(" ").toLowerCase();

  const item = SHOP[name];

  if (!item) {
    return message.reply(
      "I couldn't find that item. Type `M shop` to see the shop."
    );
  }

  if (item.type === "bond" && user.bond) {
    return message.reply(
      "You already have an active bond. End it before buying another."
    );
  }

  if (!spendCookies(user, item.price)) {
    return message.reply(
      `You need ${item.price} cookies.`
    );
  }

  giveItem(user, name);

  saveUsers();

  const folder = {
    food: "food",
    battle: "potions",
    bond: "bonds"
  }[item.type];

  const filename = name.replace(/[^a-z0-9]+/g, "_") + ".png";
  const imagePath = path.join(__dirname, "assets", folder, filename);

  const purchaseMessage =
    `🛍️ Purchased **${item.label}** for ${item.price} cookies!`;

  if (fs.existsSync(imagePath)) {
    return message.reply({
      content: purchaseMessage,
      files: [imagePath]
    });
  }

  return message.reply(purchaseMessage);
}
    // ================= PET COLLECTION =================
    if (head === "pets") {
      const groups = LOCATIONS.map(location =>
        `**${location.name}** (level ${location.level})\n` +
        PETS
          .filter(p => p.location === location.name)
          .map(p =>
            `${ownedPet(user, p.name) ? "✅" : "▫️"} ${p.name} — ${p.rarity}`
          )
          .join("\n")
      ).join("\n\n");

      return message.reply({
        embeds: [
          embed(
            `🐾 Pet Collection (${user.pets.length}/${PETS.length})`,
            groups
          )
        ]
      });
    }

    // ================= LOCATIONS =================
    if (head === "locations") {
      const requested = parts.join(" ");

      if (requested) {
        const location = LOCATIONS.find(
          loc => loc.name.toLowerCase() === requested.toLowerCase()
        );

        if (!location) {
          return message.reply(
            "I couldn't find that location. Use M locations to see them all."
          );
        }

        const file = location.image
          ? asset(`locations/${location.image}`)
          : null;

        const e = embed(
          location.name,
          `Unlocks at member level ${location.level}. ` +
          (
            locationUnlocked(user, location)
              ? "You have unlocked this location!"
              : "This location is still locked for you."
          )
        );

        if (file) {
          e.setImage(`attachment://${path.basename(file)}`);

          return message.reply({
            embeds: [e],
            files: [file]
          });
        }

        return message.reply({
          embeds: [e]
        });
      }

      const rows = LOCATIONS.map(location =>
        `${locationUnlocked(user, location) ? "🌟" : "🔒"} **${location.name}** — Level ${location.level}` +
        (
          locationUnlocked(user, location)
            ? " • Unlocked"
            : " • Locked"
        )
      ).join("\n");

      return message.reply({
        embeds: [
          embed(
            "🗺️ Cookie Kingdom Locations",
            rows
          )
        ]
      });
    }

    // ================= SELECT PET =================
    if (head === "select") {
      const name = parts.join(" ");

      const pet = ownedPet(user, name);

      if (!pet) {
        return message.reply(
          "You don't own that pet. Check `M inv`."
        );
      }

      user.selectedPet = pet.name;

      saveUsers();

      return message.reply(
        `🐾 **${pet.name}** is now your selected pet!`
      );
    }

    // ================= COOKIE FIND =================
    if (
      head === "cookie" &&
      parts[0]?.toLowerCase() === "find"
    ) {
      return startFind(
        message,
        user,
        parts.slice(1)
      );
    }

    // ================= FEED PET =================
    if (head === "feed") {
      const text = parts.join(" ");

      const match = text.match(
        /^(.+?)\s+with\s+(.+)$/i
      );

      if (!match) {
        return message.reply(
          "Usage: M feed Pet Name with Cookie Biscuit"
        );
      }

      const pet = ownedPet(
        user,
        match[1].trim()
      );

      const itemName = match[2]
        .trim()
        .toLowerCase();

      const item = SHOP[itemName];

      if (
        !pet ||
        !item ||
        item.type !== "food"
      ) {
        return message.reply(
          "Check the pet name and food item. Food: Cookie Biscuit, Berry Cupcake, Paw Treat."
        );
      }

      if (!takeItem(user, itemName)) {
        return message.reply(
          `You don't have a ${item.label}.`
        );
      }

      const ups = petLevel(pet, item.xp);

      saveUsers();

      return message.reply(
        `🍓 ${pet.name} gained ${item.xp} Pet XP!` +
        (
          ups
            ? ` Level up! Now level ${pet.level}.`
            : ""
        )
      );
    }

    // ================= OPEN CHEST =================
    if (
      head === "open" &&
      parts[0]?.toLowerCase() === "chest"
    ) {
      const tier = parts[1]?.toLowerCase() ||
        ["common", "rare", "legendary"].find(
          t => hasItem(user, `${t} chest`)
        );

      const chest = CHESTS[tier];

      if (
        !chest ||
        !takeItem(user, `${tier} chest`)
      ) {
        return message.reply(
          "You don't have that chest. Usage: M open chest [common|rare|legendary]"
        );
      }

      const cookies = rand(...chest.cookies);
      const xp = rand(...chest.xp);

      addCookies(user, cookies);

      const levels = addXP(user, xp);

      saveUsers();

      return message.reply(
        `🎁 **${tier} chest opened!**\n` +
        `🍪 ${cookies} cookies\n` +
        `✨ ${xp} XP` +
        (
          levels
            ? `\n⭐ You reached level ${user.level}!`
            : ""
        )
      );
    }

    // ================= COOKIE GAMES =================
    if (
      head === "cookie" &&
      ["flip", "slots", "dice"].includes(
        (parts[0] || "").toLowerCase()
      )
    ) {
      const game = parts.shift().toLowerCase();

      const amount = Number(parts[0]);

      if (
        !Number.isInteger(amount) ||
        amount < 1
      ) {
        return message.reply(
          `Usage: M cookie ${game} amount` +
          (
            game === "flip"
              ? " heads|tails"
              : game === "dice"
                ? " number(1-6)"
                : ""
          )
        );
      }

      if (amount > user.cookies) {
        return message.reply(
          "You don't have enough cookies."
        );
      }

      // COOKIE FLIP
      if (game === "flip") {
        const choice = (parts[1] || "").toLowerCase();

        if (!["heads", "tails"].includes(choice)) {
          return message.reply(
            "Choose heads or tails."
          );
        }

        spendCookies(user, amount);

        const result = pick([
          "heads",
          "tails"
        ]);

        const won = result === choice;

        if (won) {
          addCookies(user, amount * 2);
        }

        saveUsers();

        return message.reply(
          `🪙 It landed on **${result}**. ` +
          (
            won
              ? `You won ${amount} cookies!`
              : `You lost ${amount} cookies.`
          )
        );
      }

      // COOKIE DICE
      if (game === "dice") {
        const guess = Number(parts[1]);

        if (
          !Number.isInteger(guess) ||
          guess < 1 ||
          guess > 6
        ) {
          return message.reply(
            "Choose a number from 1 to 6."
          );
        }

        spendCookies(user, amount);

        const roll = rand(1, 6);

        const won = roll === guess;

        if (won) {
          addCookies(user, amount * 5);
        }

        saveUsers();

        return message.reply(
          `🎲 You rolled **${roll}**. ` +
          (
            won
              ? `You won ${amount * 4} net cookies!`
              : `You lost ${amount} cookies.`
          )
        );
      }

      // COOKIE SLOTS
      spendCookies(user, amount);

      const symbols = [
        "🍪",
        "⭐",
        "🍓",
        "💎",
        "🌙"
      ];

      const result = [
        pick(symbols),
        pick(symbols),
        pick(symbols)
      ];

      const won = result.every(
        x => x === result[0]
      );

      const pair =
        !won &&
        (
          result[0] === result[1] ||
          result[1] === result[2] ||
          result[0] === result[2]
        );

      const prize = won
        ? amount * 8
        : pair
          ? amount * 2
          : 0;

      if (prize) {
        addCookies(user, prize);
      }

      saveUsers();

      return message.reply(
        `🎰 ${result.join(" | ")}\n` +
        (
          won
            ? `JACKPOT! You won ${prize} cookies!`
            : pair
              ? `Pair! You won ${prize} cookies!`
              : `No win — you lost ${amount} cookies.`
        )
      );
    }

    // ================= BATTLES =================
    if (head === "battle") {
      // USE A BATTLE ITEM
      if ((parts[0] || "").toLowerCase() === "use") {
        const potion = parts
          .slice(1)
          .join(" ")
          .toLowerCase();

        const item = SHOP[potion];

        if (!item || item.type !== "battle") {
          return message.reply(
            "Choose Health Potion, Defense Potion, or Attack Potion."
          );
        }

        if (!takeItem(user, potion)) {
          return message.reply(
            `You don't have a ${item.label}.`
          );
        }

        user._battleBoost = user._battleBoost || {
          attack: 0,
          defense: 0,
          health: 0
        };

        if (item.effect === "health") {
          user._battleBoost.health += 30;
        }

        if (item.effect === "defense") {
          user._battleBoost.defense += 5;
        }

        if (item.effect === "attack") {
          user._battleBoost.attack += 5;
        }

        saveUsers();

        return message.reply(
          `🧪 ${item.label} is ready for your next battle.`
        );
      }

      const sub = (parts[0] || "").toLowerCase();

      // ACCEPT OR DECLINE PVP
      if (
        sub === "accept" ||
        sub === "decline"
      ) {
        const req = pendingBattles.get(
          message.author.id
        );

        if (!req) {
          return message.reply(
            "You don't have a pending battle request."
          );
        }

        pendingBattles.delete(message.author.id);

        if (sub === "decline") {
          return message.reply(
            "Battle request declined."
          );
        }

        const other = ensureUser(
          req.from,
          req.fromName
        );

        if (!activePet(user) || !activePet(other)) {
          return message.reply(
            "Both players need to own a pet before battling."
          );
        }

        const key = [
          req.from,
          message.author.id
        ].sort().join(":");

        const counter = dailyCounter(
          pvpDaily,
          key
        );

        if (counter.count >= 2) {
          return message.reply(
            "You two have already battled twice today."
          );
        }

        if (
          req.wager > 0 &&
          (
            user.cookies < req.wager ||
            other.cookies < req.wager
          )
        ) {
          return message.reply(
            "One player no longer has enough cookies for the wager."
          );
        }

        counter.count++;

        user.lastBattle = Date.now();
        other.lastBattle = Date.now();

        saveUsers();

        await message.reply(
          `⚔️ You accepted ${req.fromName}'s challenge!`
        );

        return battleResult(
          message.channel,
          other,
          user,
          {
            mult: 1,
            reward: 0,
            penalty: 0
          },
          "pvp",
          req.wager
        );
      }

      // CHALLENGE ANOTHER MEMBER
      const target = message.mentions.users.first();

      if (target) {
        if (
          user.lastBattle &&
          Date.now() - user.lastBattle < 15000
        ) {
          return message.reply(
            "Please wait 15 seconds between battles."
          );
        }

        if (
          target.bot ||
          target.id === message.author.id
        ) {
          return message.reply(
            "Choose another human player."
          );
        }

        if (!activePet(user)) {
          return message.reply(
            "You need a pet first. Try Cookie Find!"
          );
        }

        const wager = Number(
          parts.find(x => /^\d+$/.test(x))
        ) || 0;

        if (
          wager < 0 ||
          wager > user.cookies
        ) {
          return message.reply(
            "You don't have enough cookies for that wager."
          );
        }

        pendingBattles.set(target.id, {
          from: message.author.id,
          fromName: message.author.username,
          wager,
          expires: Date.now() + 60000
        });

        setTimeout(() => {
          const r = pendingBattles.get(target.id);

          if (
            r &&
            r.from === message.author.id
          ) {
            pendingBattles.delete(target.id);
          }
        }, 60000);

        return message.reply(
          `⚔️ <@${target.id}>, <@${message.author.id}> challenged you to a pet battle` +
          (
            wager
              ? ` with a ${wager}-cookie wager`
              : ""
          ) +
          `! Both players must agree. Type 'M battle accept' or 'M battle decline' within 60 seconds.`
        );
      }

      // SYSTEM BATTLE
      const difficultyName = [
        "easy",
        "medium",
        "hard"
      ].includes(sub)
        ? sub
        : "easy";

      const difficulty = {
        easy: {
          mult: 0.75,
          reward: 30,
          penalty: 15
        },

        medium: {
          mult: 1,
          reward: 60,
          penalty: 30
        },

        hard: {
          mult: 1.25,
          reward: 100,
          penalty: 50
        }
      }[difficultyName];

      if (!activePet(user)) {
        return message.reply(
          "You need a pet first. Try Cookie Find!"
        );
      }

      if (
        user.lastBattle &&
        Date.now() - user.lastBattle < 15000
      ) {
        return message.reply(
          "Please wait 15 seconds between battles."
        );
      }

      user.lastBattle = Date.now();

      saveUsers();

      return battleResult(
        message.channel,
        user,
        null,
        difficulty,
        "system"
      );
    }

    // ================= BONDS =================
    if (head === "bond") {
      const action = (parts.shift() || "").toLowerCase();

      // OFFER
      if (action === "offer") {
        const target = message.mentions.users.first();

        const type = (
          parts.find(x =>
            ["friendship", "family", "marriage"].includes(
              x.toLowerCase()
            )
          ) || "friendship"
        ).toLowerCase();

        const item = `${type} bond`;

        if (
          !target ||
          target.bot ||
          target.id === message.author.id
        ) {
          return message.reply(
            "Usage: M bond offer @user friendship|family|marriage"
          );
        }

        if (user.bond) {
          return message.reply(
            "You already have an active bond."
          );
        }

        if (!hasItem(user, item)) {
          return message.reply(
            `You need to buy a ${type} bond first.`
          );
        }

        bondOffers.set(target.id, {
          from: message.author.id,
          type,
          item,
          buyerId: message.author.id
        });

        setTimeout(() => {
          const offer = bondOffers.get(target.id);

          if (
            offer &&
            offer.from === message.author.id
          ) {
            bondOffers.delete(target.id);
          }
        }, 60000);

        return message.reply(
          `<@${target.id}> — <@${message.author.id}> offered you a **${type} bond**. Type 'M bond accept' or 'M bond decline' within 60 seconds.`
        );
      }

      // ACCEPT OR DECLINE
      if (
        action === "accept" ||
        action === "decline"
      ) {
        const offer = bondOffers.get(
          message.author.id
        );

        if (!offer) {
          return message.reply(
            "You don't have a pending bond offer."
          );
        }

        bondOffers.delete(message.author.id);

        const buyer = ensureUser(
          offer.buyerId,
          users[offer.buyerId]?.username
        );

        if (action === "decline") {
          return message.reply(
            "Bond offer declined. The bond item stays with its buyer."
          );
        }

        if (user.bond || buyer.bond) {
          return message.reply(
            "One of you already has an active bond. The item stays with its buyer."
          );
        }

        if (!takeItem(buyer, offer.item)) {
          return message.reply(
            "The bond item is no longer available."
          );
        }

        const bond = {
          type: offer.type,
          partnerId: message.author.id,
          buyerId: offer.buyerId,
          startedAt: Date.now(),
          lastClaim: null
        };

        buyer.bond = {
          ...bond,
          partnerId: message.author.id
        };

        user.bond = {
          ...bond,
          partnerId: offer.buyerId
        };

        saveUsers();

        return message.reply(
          `💞 You and <@${offer.buyerId}> are now bonded!`
        );
      }

      // END BOND
      if (action === "end") {
        if (!user.bond) {
          return message.reply(
            "You don't have an active bond."
          );
        }

        const partnerId = user.bond.partnerId;
        const buyerId = user.bond.buyerId;

        const partner = ensureUser(
          partnerId,
          users[partnerId]?.username
        );

        if (buyerId === message.author.id) {
          giveItem(
            user,
            `${user.bond.type} bond`
          );

        } else if (buyerId === partnerId) {
          giveItem(
            partner,
            `${partner.bond?.type || user.bond.type} bond`
          );
        }

        user.bond = null;
        partner.bond = null;

        saveUsers();

        return message.reply(
          "The bond has ended. The bond item has been returned to its original buyer."
        );
      }

      // CLAIM BOND BONUS
      if (action === "claim") {
        if (!user.bond) {
          return message.reply(
            "You don't have an active bond."
          );
        }

        const partner = ensureUser(
          user.bond.partnerId,
          users[user.bond.partnerId]?.username
        );

        if (
          user.bond.lastClaim === dateKey() ||
          partner.bond?.lastClaim === dateKey()
        ) {
          return message.reply(
            "Your bond cookies have already been collected today."
          );
        }

        const daily = {
          friendship: 10,
          family: 25,
          marriage: 50
        }[user.bond.type] || 10;

        addCookies(user, daily);
        addCookies(partner, daily);

        user.bond.lastClaim = dateKey();
        partner.bond.lastClaim = dateKey();

        saveUsers();

        return message.reply(
          `💞 Bond bonus collected! You and <@${partner.id}> each received **${daily} cookies**.`
        );
      }

      return message.reply(
        "Bond commands: M bond offer @user friendship|family|marriage • M bond accept • M bond decline • M bond claim • M bond end"
      );
    }

    // ================= DAILY QUESTS =================
    if (
      head === "quest" &&
      (parts[0] || "").toLowerCase() !== "claim"
    ) {
      const today = dateKey();

      user.quest = user.quest || {
        date: today,
        find: 0,
        battles: 0,
        messages: 0,
        claimed: []
      };

      if (user.quest.date !== today) {
        user.quest = {
          date: today,
          find: 0,
          battles: 0,
          messages: 0,
          claimed: []
        };
      }

      user.quest.claimed = Array.isArray(user.quest.claimed)
        ? user.quest.claimed
        : [];

      const tasks = [
        {
          id: "find",
          label: "Complete 1 Cookie Find",
          goal: 1,
          reward: 30
        },
        {
          id: "battles",
          label: "Win 1 battle",
          goal: 1,
          reward: 35
        },
        {
          id: "messages",
          label: "Send 10 messages",
          goal: 10,
          reward: 25
        }
      ];

      return message.reply({
        embeds: [
          embed(
            "📜 Daily Quests",
            tasks.map(task =>
              `${user.quest[task.id] >= task.goal ? "✅" : "▫️"} ` +
              `${task.label} — ` +
              `${Math.min(user.quest[task.id], task.goal)}/${task.goal} ` +
              `(${task.reward} cookies)` +
              `${user.quest.claimed.includes(task.id) ? " • claimed" : ""}`
            ).join("\n\n")
          )
        ]
      });
    }

    // ================= CLAIM QUEST =================
    if (
      head === "quest" &&
      (parts[0] || "").toLowerCase() === "claim"
    ) {
      const id = (parts[1] || "").toLowerCase();

      const today = dateKey();

      user.quest = user.quest || {
        date: today,
        find: 0,
        battles: 0,
        messages: 0,
        claimed: []
      };

      if (user.quest.date !== today) {
        user.quest = {
          date: today,
          find: 0,
          battles: 0,
          messages: 0,
          claimed: []
        };
      }

      user.quest.claimed = Array.isArray(user.quest.claimed)
        ? user.quest.claimed
        : [];

      const tasks = {
        find: {
          goal: 1,
          reward: 30
        },

        battles: {
          goal: 1,
          reward: 35
        },

        messages: {
          goal: 10,
          reward: 25
        }
      };

      const task = tasks[id];

      if (!task) {
        return message.reply(
          "Claim with: M quest claim find, battles, or messages."
        );
      }

      if (user.quest.claimed.includes(id)) {
        return message.reply(
          "You already claimed that quest reward today."
        );
      }

      if (
        (Number(user.quest[id]) || 0) < task.goal
      ) {
        return message.reply(
          `Quest not complete yet: ${user.quest[id] || 0}/${task.goal}.`
        );
      }

      user.quest.claimed.push(id);

      addCookies(user, task.reward);

      saveUsers();

      return message.reply(
        `🎉 Quest complete! You received ${task.reward} cookies.`
      );
    }

    // ================= ACHIEVEMENTS =================
    if (head === "achievements") {
      const achievements = [
        `🍪 Lifetime cookies: ${fmt(user.lifetimeCookies)}`,
        `🐾 Pets collected: ${user.pets.length}/${PETS.length}`,
        `⚔️ Battle wins: ${user.stats.battleWins}`,
        `🧭 Cookie Finds: ${user.stats.finds}`,
        `⭐ Member level: ${user.level}`
      ];

      return message.reply({
        embeds: [
          embed(
            "🏅 Achievements",
            achievements.join("\n")
          )
        ]
      });
    }

  } catch (error) {
    console.error(
      "Error handling message:",
      error
    );

    try {
      await message.reply(
        "Something went wrong while processing that command. Please try again, and let staff know if it continues."
      );
    } catch {}
  }
});

// ================= TERMS BUTTONS =================
client.on("interactionCreate", async interaction => {
  if (!interaction.isButton()) return;

  if (
    ![
      "mili_terms_accept",
      "mili_terms_decline"
    ].includes(interaction.customId)
  ) {
    return;
  }

  const user = ensureUser(
    interaction.user.id,
    interaction.user.username
  );

  if (interaction.customId === "mili_terms_accept") {
    user.acceptedTerms = true;

    saveUsers();

    return interaction.update({
      content:
        "✅ Terms accepted! Mili's Cookie Kingdom is now unlocked. Type `M help` to begin.",
      embeds: [],
      components: []
    });
  }

  user.acceptedTerms = false;

  saveUsers();

  return interaction.update({
    content:
      "You declined the terms. Game commands will remain locked. You can review them again with `M terms`.",
    embeds: [],
    components: []
  });
});

// ================= READY =================
client.once("ready", async () => {
  console.log(
    `Mili online as ${client.user.tag}`
  );

  try {
    await rest.put(
      Routes.applicationGuildCommands(
        CLIENT_ID,
        GUILD_ID
      ),
      {
        body: []
      }
    );

    console.log("Guild slash commands cleared.");

  } catch (error) {
    console.error(
      "Could not clear old slash commands:",
      error
    );
  }

  await checkForNewDay();
});

// Check every 30 seconds for a missed midnight rollover.
setInterval(() => {
  checkForNewDay().catch(console.error);
}, 30000);

// ================= ERROR HANDLING =================
client.on("error", console.error);

process.on("unhandledRejection", error => {
  console.error(
    "Unhandled promise rejection:",
    error
  );
});

// ================= LOGIN =================
client.login(TOKEN).catch(error => {
  console.error(
    "Discord login failed:",
    error
  );

  process.exit(1);
});
