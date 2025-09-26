require("dotenv").config();
const { Client, GatewayIntentBits } = require("discord.js");
const fetch = require("node-fetch"); // Node.js <18

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

// Kiểm tra token và key
if (!process.env.DISCORD_TOKEN) console.error("❌ DISCORD_TOKEN không tồn tại!");
if (!process.env.OPENROUTER_API_KEY) console.error("❌ OPENROUTER_API_KEY không tồn tại!");

// Khi bot login thành công
client.once("ready", () => {
  console.log(`🤖 Bot đã đăng nhập với tên: ${client.user.tag}`);
});

// Xử lý tin nhắn
client.on("messageCreate", async (message) => {
  if (message.author.bot) return;

  if (message.mentions.has(client.user)) {
    const content = message.content.replace(/<@!?\d+>/, "").trim();
    if (!content) return message.reply("Bạn cần nói gì đó sau khi mention mình nhé!");

    try {
      await message.channel.sendTyping();

      if (content.toLowerCase().startsWith("image:")) {
        const prompt = content.replace(/^image:/i, "").trim();
        try {
          const imageUrl = await generateImage(prompt);
          return message.reply({ content: "Đây là ảnh bạn yêu cầu:", files: [imageUrl] });
        } catch (err) {
          console.error(err);
          return message.reply(err.message);
        }
      }

      const botReply = await askOpenRouter(content);
      message.reply(botReply);

    } catch (err) {
      console.error("❌ Lỗi khi xử lý tin nhắn:", err);
      message.reply("⚠️ Có lỗi xảy ra khi xử lý tin nhắn.");
    }
  }
});

// Hàm gọi OpenRouter API (text)
async function askOpenRouter(prompt) {
  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 1500
      }),
    });

    const data = await response.json();
    console.log("OpenRouter API response:", data);

    if (data.error) return `⚠️ API error: ${data.error.message}`;

    return data.choices?.[0]?.message?.content || "⚠️ Không có phản hồi từ API.";
  } catch (err) {
    console.error("❌ Lỗi khi gọi OpenRouter API:", err);
    return "⚠️ Lỗi khi gọi API OpenRouter.";
  }
}

// Hàm tạo ảnh với bắt lỗi JSON
async function generateImage(prompt) {
  try {
    const response = await fetch("https://openrouter.ai/api/v1/images/generations", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "openai-image-1",
        prompt: prompt,
        size: "1024x1024",
      }),
    });

    const text = await response.text(); // đọc raw text
    let data;
    try {
      data = JSON.parse(text);
    } catch (err) {
      console.error("❌ Không parse được JSON:", text);
      throw new Error("⚠️ API trả về dữ liệu không hợp lệ. Có thể hết credit hoặc server lỗi.");
    }

    console.log("OpenRouter Image API response:", data);

    if (data.error) throw new Error(data.error.message || "⚠️ Lỗi tạo ảnh từ API");
    if (!data.data || !data.data[0].url) throw new Error("⚠️ Không có URL ảnh trong response");

    return data.data[0].url;

  } catch (err) {
    console.error("❌ Lỗi khi tạo ảnh:", err);
    throw new Error(err.message || "⚠️ Lỗi khi tạo ảnh. Có thể do hết credit hoặc prompt quá dài.");
  }
}

// Login bot
client.login(process.env.DISCORD_TOKEN);
