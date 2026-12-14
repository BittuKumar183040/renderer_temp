import mongoose from "mongoose";

// One plain connection to MongoDB. No DNS helpers: the connection string
// (SRV or not) is used exactly as it is written in .env.
export async function connectDB() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    console.warn("MONGODB_URI is not set. Models and settings are off.");
    return;
  }

  try {
    await mongoose.connect(uri, {
      dbName: process.env.MONGODB_DB || "model-studio",
      serverSelectionTimeoutMS: 15000,
    });
    console.log(`MongoDB connected (${mongoose.connection.name})`);
  } catch (error) {
    // The API still runs. Data routes answer 503 until the DB is up.
    console.error("MongoDB connection failed:", error.message);
    console.error("Check MONGODB_URI and the Atlas IP allow list.");
  }
}

// True when mongoose has a live connection.
export function isDBReady() {
  return mongoose.connection.readyState === 1;
}
