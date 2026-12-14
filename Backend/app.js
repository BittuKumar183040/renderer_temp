import express from "express";
import cors from "cors";
import path from "node:path";
import modelsRouter from "./routes/models.js";
import settingsRouter from "./routes/settings.js";
import Model from "./models/Model.js";
import { isDBReady } from "./config/db.js";
import { uploadDir } from "./config/upload.js";
import requireUser from "./middleware/identifyUser.js";

const app = express();

const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({ origin: allowedOrigins, allowedHeaders: ["Content-Type", "X-User-Id"] }));
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/models", modelsRouter);
app.use("/api/settings", settingsRouter);

// Serve a stored model file to its owner only: /uploads/<file>?u=<user id>.
// The id goes in the query, because a model loader cannot send a header.
app.get("/uploads/:file", requireUser, async (req, res, next) => {
  try {
    if (!isDBReady()) {
      return res.status(503).json({ message: "Database is not connected." });
    }

    // basename() stops "../" tricks.
    const fileName = path.basename(req.params.file);
    const model = await Model.findOne({ fileName });

    if (!model) return res.status(404).json({ message: "File not found." });
    if (model.owner !== req.userId) {
      return res.status(403).json({ message: "This file belongs to another user." });
    }

    res.sendFile(path.join(uploadDir, fileName));
  } catch (error) {
    next(error);
  }
});

app.use((req, res) => {
  res.status(404).json({ message: "Route not found." });
});

// One error handler for Multer, bad JSON and route errors.
app.use((error, req, res, next) => {
  if (error.name === "MulterError") {
    const tooLarge = error.code === "LIMIT_FILE_SIZE";
    return res.status(tooLarge ? 413 : 400).json({
      message: tooLarge ? "File is larger than 50 MB." : error.message,
    });
  }

  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Request body is not valid JSON." });
  }

  console.error(error.message);
  res.status(error.status || 500).json({ message: error.message || "Server error." });
});

export default app;
