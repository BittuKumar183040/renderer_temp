import { isDBReady } from "../config/db.js";

// Data routes need MongoDB. Answer with a clear message if it is not connected.
export default function requireDB(req, res, next) {
  if (isDBReady()) return next();

  res.status(503).json({
    message: "Database is not connected. Set MONGODB_URI in Backend/.env and restart.",
  });
}
