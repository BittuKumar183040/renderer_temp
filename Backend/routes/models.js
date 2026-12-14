import path from "node:path";
import fs from "node:fs/promises";
import { Router } from "express";
import mongoose from "mongoose";
import Model from "../models/Model.js";
import upload, { uploadDir } from "../config/upload.js";
import { isDBReady } from "../config/db.js";
import requireUser from "../middleware/identifyUser.js";

const router = Router();

// Every route here works on the models of one user only.
router.use(requireUser);

// List the models of the caller, newest first.
router.get("/", async (req, res, next) => {
  try {
    // Without a database the library is simply empty.
    if (!isDBReady()) return res.json({ models: [] });

    const models = await Model.find({ owner: req.userId }).sort({ createdAt: -1 });

    // Hide records whose file is gone, so the app never lists a broken model.
    const files = new Set(await fs.readdir(uploadDir).catch(() => []));
    res.json({ models: models.filter((model) => files.has(model.fileName)) });
  } catch (error) {
    next(error);
  }
});

// Upload one .glb / .gltf file. Multer writes it to Backend/uploads.
router.post("/", upload.single("model"), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file received. Use the field name "model".' });
    }

    if (!isDBReady()) {
      // Without a database we cannot keep a record, so remove the file again.
      await fs.unlink(req.file.path).catch(() => {});
      return res.status(503).json({
        message: "Database is not connected. Set MONGODB_URI in Backend/.env and restart.",
      });
    }

    const model = await Model.create({
      owner: req.userId,
      name: req.body.name?.trim() || req.file.originalname,
      fileName: req.file.filename,
      size: req.file.size,
    });

    res.status(201).json({ model });
  } catch (error) {
    next(error);
  }
});

// Delete one of the caller's models and its file on disk.
router.delete("/:id", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: "Model not found." });
    }

    const model = await Model.findOne({ _id: req.params.id, owner: req.userId });
    if (!model) return res.status(404).json({ message: "Model not found." });

    await fs.unlink(path.join(uploadDir, model.fileName)).catch(() => {});
    await model.deleteOne();

    res.json({ message: "Model deleted." });
  } catch (error) {
    next(error);
  }
});

export default router;
