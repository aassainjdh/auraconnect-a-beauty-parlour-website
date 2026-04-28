const mongoose = require("mongoose");

// Define the RecommendedProduct Schema
const recommendedProductSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
    },
    category: {
      type: String,
      required: [true, "Category is required"],
      trim: true,
    },
    type: {
      type: String,
      default: "other",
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
    rating: {
      type: Number,
      default: 4,
      min: 1,
      max: 5,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { versionKey: false }
);

// Create and export the RecommendedProduct model
module.exports = mongoose.model("RecommendedProduct", recommendedProductSchema);
