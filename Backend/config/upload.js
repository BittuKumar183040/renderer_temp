import path from "node:path";
import fs from "node:fs";
import multer from "multer";

export const uploadDir = path.resolve("uploads");
fs.mkdirSync(uploadDir, { recursive: true });

const allowedExtensions = [".glb", ".gltf"];

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    // Keep the name readable and safe: "chair model.glb" -> "172345-chair-model.glb"
    const cleanName = path
      .basename(file.originalname, path.extname(file.originalname))
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60);

    const extension = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${cleanName || "model"}${extension}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (!allowedExtensions.includes(extension)) {
      const error = new Error("Only .glb and .gltf files are allowed.");
      error.status = 400;
      return cb(error);
    }
    cb(null, true);
  },
});

export default upload;
