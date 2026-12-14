import mongoose from "mongoose";

// One document per user. A save replaces the values, so the collection
// stays small and the viewer always reads the current look.
const settingSchema = new mongoose.Schema(
  {
    // Static browser id. A user reads back only their own settings.
    owner: { type: String, required: true, index: true },
    backgroundColor: { type: String, default: "#eef1f6" },
    materialColor: { type: String, default: "#ffffff" },
    wireframe: { type: Boolean, default: false },
    autoRotate: { type: Boolean, default: true },
    environment: { type: String, default: "none" },
    metalness: { type: Number, default: 0.1 },
    roughness: { type: Number, default: 0.45 },
  },
  { timestamps: true }
);

settingSchema.set("toJSON", {
  virtuals: true,
  versionKey: false,
  transform(doc, result) {
    result.id = result._id.toString();
    delete result._id;
    // The owner stays on the server. The client knows its own id.
    delete result.owner;
  },
});

export default mongoose.model("Setting", settingSchema);
