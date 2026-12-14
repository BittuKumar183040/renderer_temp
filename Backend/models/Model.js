import mongoose from "mongoose";

const modelSchema = new mongoose.Schema(
  {
    // Static browser id. It keeps every user's models apart.
    owner: { type: String, required: true, index: true },
    name: { type: String, required: true },
    fileName: { type: String, required: true },
    size: { type: Number, required: true },
  },
  { timestamps: true }
);

// Expose "id" instead of "_id" and build the public file URL.
modelSchema.set("toJSON", {
  virtuals: true,
  versionKey: false,
  transform(doc, result) {
    result.id = result._id.toString();
    delete result._id;
    // The owner stays on the server. The client knows its own id.
    delete result.owner;
    result.url = `/uploads/${result.fileName}`;
  },
});

export default mongoose.model("Model", modelSchema);
