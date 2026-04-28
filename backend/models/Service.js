const mongoose = require("mongoose");

const ServiceSchema = new mongoose.Schema({
  name: { type: String, required: true },
  price: { type: Number, required: true },
  description: { type: String, required: true },
  image: { type: String },
  images: { type: [String], default: [] },
  video: { type: String, default: "" },
  duration: { type: String }, // Optional: e.g. "45 mins"
});

module.exports = mongoose.model("Service", ServiceSchema);
