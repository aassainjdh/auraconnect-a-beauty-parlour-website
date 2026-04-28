const mongoose = require("mongoose");

const OfferSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  discount: { type: String, required: true },
  image: { type: String },
  images: { type: [String], default: [] },
  video: { type: String, default: "" },
  validTill: { type: String },
  expiresAt: { type: Date, index: { expires: 0 } }, // MongoDB TTL index auto-deletes the document
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Offer", OfferSchema);
