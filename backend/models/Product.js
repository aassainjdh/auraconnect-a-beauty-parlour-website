const mongoose = require("mongoose");

// Define the Product Schema
const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
    },
    price: {
      type: Number,
      required: [true, "Product price is required"],
      min: [0, "Price must be a positive number"],
    },
    description: {
      type: String,
      default: "No description available.",
      trim: true,
    },
    image: {
      type: String,
      default: "", // URL or local /uploads path
    },
    images: {
      type: [String],
      default: [], // Array of image URLs
    },
    video: {
      type: String,
      default: "",
    },
    rating: {
      type: Number,
      default: 4,
      min: 1,
      max: 5,
    },
    inStock: {
      type: Boolean,
      default: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { versionKey: false }
);

// Create and export the Product model
module.exports = mongoose.model("Product", productSchema);
