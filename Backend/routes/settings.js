import { Router } from "express";
import Setting from "../models/Setting.js";
import requireUser from "../middleware/identifyUser.js";
import requireDB from "../middleware/requireDB.js";

const router = Router();

// HDRI presets the viewer knows. "none" means the plain lights only.
const ENVIRONMENTS = [
  "none",
  "studio",
  "city",
  "dawn",
  "sunset",
  "warehouse",
  "forest",
  "park",
  "lobby",
  "apartment",
  "night",
];

const isHexColor = (value) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);

// Every route below works on the settings of one user only.
router.use(requireUser, requireDB);

// Read the current viewer settings of the caller.
router.get("/", async (req, res, next) => {
  try {
    const setting = await Setting.findOne({ owner: req.userId }).sort({ updatedAt: -1 });
    res.json({ setting });
  } catch (error) {
    next(error);
  }
});

// Save the viewer settings. The user has one document, so a save replaces it.
router.post("/", async (req, res, next) => {
  const { backgroundColor, materialColor, wireframe, autoRotate, metalness, roughness, environment } =
    req.body;

  if (!isHexColor(backgroundColor) || !isHexColor(materialColor)) {
    return res.status(400).json({ message: "Colors must be hex values, for example #eef1f6." });
  }

  const values = {
    backgroundColor,
    materialColor,
    wireframe: Boolean(wireframe),
    autoRotate: Boolean(autoRotate),
    environment: ENVIRONMENTS.includes(environment) ? environment : "none",
    metalness: Number(metalness) || 0,
    roughness: Number(roughness) || 0,
  };

  try {
    const setting = await Setting.findOneAndUpdate(
      { owner: req.userId },
      { $set: values },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    res.json({ setting });
  } catch (error) {
    next(error);
  }
});

export default router;
