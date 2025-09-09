require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const crypto = require("crypto");
const path = require("path");
const multer = require("multer");

const app = express();
app.use(cors());
app.use(express.json());
app.use("/uploads", express.static("uploads"));
app.use(express.static(path.join(__dirname, "../frontend/build")));

// --- Multer setup ---
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/"); // store in /uploads
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + "-" + file.originalname);
  },
});
function fileFilter(req, file, cb) {
  if (file.mimetype.startsWith("image/") || file.mimetype.startsWith("video/")) {
    cb(null, true);
  } else {
    cb(new Error("Only image and video files are allowed!"), false);
  }
}
const upload = multer({ storage, fileFilter });

// --- Constants ---
const SHARE_SECRET = process.env.SHARE_SECRET || "supersecret";

// --- Mongo Models ---
const PollSchema = new mongoose.Schema({
  question: String,
  options: [{ id: String, text: String, votes: { type: Number, default: 0 } }],
  thumbUrl: String,
  mediaUrl: String,
  expiresAt: Date,
});
const Poll = mongoose.model("Poll", PollSchema);

// --- Helpers ---
function sign(payload, secret) {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}
function generateSignedLink(req, pollId, ttlMs = 5 * 60 * 1000) {
  const ts = Date.now() + ttlMs;
  const payload = `${pollId}:${ts}`;
  const sig = sign(payload, SHARE_SECRET);
  const baseUrl = `${req.protocol}://${req.get("host")}`;
  return `${baseUrl}/poll/${pollId}?ts=${ts}&sig=${sig}`;
}

// --- OG Render for iMessage ---
function renderOgHtml(poll, req) {
  const baseUrl = `${req.protocol}://${req.get("host")}`;
  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>Poll — ${poll.question}</title>
      <meta property="og:title" content="Poll — ${poll.question}">
      <meta property="og:description" content="Vote now on Pyngl 🎥">
      <meta property="og:image" content="${poll.thumbUrl}">
      <meta property="og:url" content="${baseUrl}/poll/${poll.id}">
      <meta name="twitter:card" content="summary_large_image">
      <style>
        body { font-family: Arial, sans-serif; text-align:center; padding:40px; background:#f9f9f9; }
        h1 { color:#111; }
        img { max-width: 90%; border-radius: 12px; margin:20px 0; }
        p { color:#555; }
      </style>
    </head>
    <body>
      <h1>${poll.question}</h1>
      <img src="${poll.thumbUrl}" alt="Poll preview">
      <p>Open this poll in Safari to watch & vote.</p>
    </body>
    </html>
  `;
}

// --- API Routes ---

// Upload file (image/video)
app.post("/api/upload", upload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file uploaded" });
  const fileUrl = `${req.protocol}://${req.get("host")}/uploads/${req.file.filename}`;
  console.log("📂 Uploaded file:", fileUrl);
  res.json({ url: fileUrl });
});

// Create new poll
app.post("/api/polls", async (req, res) => {
  try {
    const { question, options, thumbUrl, mediaUrl, expiresAt } = req.body;
    if (!question || !options || options.length < 2) {
      return res.status(400).json({ error: "Question and at least 2 options required" });
    }
    const formattedOptions = options.map((o, idx) => ({
      id: o.id || `opt${idx + 1}`,
      text: o.text,
      votes: 0,
    }));
    const poll = new Poll({
      question,
      options: formattedOptions,
      thumbUrl,
      mediaUrl,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
    });
    await poll.save();
    res.status(201).json(poll);
  } catch (err) {
    console.error("❌ Error creating poll:", err);
    res.status(500).json({ error: "Failed to create poll" });
  }
});

// Serve OG previews
app.get("/poll/:id", async (req, res) => {
  const { ts, sig } = req.query;
  const id = req.params.id;
  const poll = await Poll.findById(id);
  if (!poll) return res.status(404).send("not found");

  if (ts && sig) {
    const payload = `${id}:${ts}`;
    const expected = sign(payload, SHARE_SECRET);
    if (sig !== expected) return res.status(403).send("Invalid signature");
    if (Date.now() > parseInt(ts)) return res.status(403).send("Link expired");
  }

  const ua = req.get("user-agent") || "";
  if (/bot|crawl|facebook|whatsapp|twitter|linkedin|embed/i.test(ua)) {
    return res.send(renderOgHtml(poll, req));
  }
  res.sendFile(path.join(__dirname, "../frontend/build/index.html"));
});

// Poll metadata
app.get("/api/polls/:id/metadata", async (req, res) => {
  const poll = await Poll.findById(req.params.id);
  if (!poll) return res.status(404).json({ error: "not found" });
  res.json(poll);
});

// Vote
app.post("/api/polls/:id/vote", async (req, res) => {
  const { optionId } = req.body;
  const poll = await Poll.findById(req.params.id);
  if (!poll) return res.status(404).json({ error: "not found" });
  const option = poll.options.find((o) => o.id === optionId);
  if (!option) return res.status(400).json({ error: "invalid option" });
  option.votes += 1;
  await poll.save();
  res.json({
    counts: poll.options.reduce((acc, o) => ({ ...acc, [o.id]: o.votes }), {}),
  });
});

// Live updates with SSE
app.get("/sse/polls/:id", async (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.flushHeaders();

  const id = req.params.id;
  const sendCounts = async () => {
    const poll = await Poll.findById(id);
    if (poll) {
      res.write(`data: ${JSON.stringify({
        type: "voteUpdate",
        counts: poll.options.reduce((a, o) => ({ ...a, [o.id]: o.votes }), {}),
      })}\n\n`);
    }
  };

  sendCounts();
  const interval = setInterval(sendCounts, 5000);
  req.on("close", () => clearInterval(interval));
});

// Share link
app.get("/api/polls/:id/share", async (req, res) => {
  const id = req.params.id;
  const poll = await Poll.findById(id);
  if (!poll) return res.status(404).json({ error: "not found" });
  const link = generateSignedLink(req, id);
  res.json({ link });
});

// PWA files
app.get("/manifest.json", (req, res) => {
  res.sendFile(path.join(__dirname, "../frontend/public/manifest.json"));
});
app.get("/service-worker.js", (req, res) => {
  res.sendFile(path.join(__dirname, "../frontend/build/service-worker.js"));
});

// --- Start server ---
mongoose
  .connect(process.env.MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => {
    console.log("✅ Connected to MongoDB Atlas");
    app.listen(process.env.PORT || 5000, () =>
      console.log(`🚀 Server running on http://localhost:${process.env.PORT || 5000}`)
    );
  })
  .catch((err) => {
    console.error("❌ MongoDB Atlas connection error:", err);
  });

// Catch-all route for React frontend
app.get(/.*/, (req, res) => {
  console.log(`Catch-all route hit for path: ${req.path}`);
  console.log(`User-Agent: ${req.get("user-agent")}`);
  res.sendFile(path.join(__dirname, "../frontend/build/index.html"));
});
