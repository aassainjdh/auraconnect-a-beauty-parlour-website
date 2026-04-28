const mongoose = require("mongoose");
const Product = require("./models/Product");

mongoose.connect("mongodb://localhost:27017/aura-connect")
  .then(async () => {
    console.log("Connected to MongoDB");
    const newProduct = new Product({
      name: "Lipstick",
      price: 10,
      description: "Smooth matte lipstick",
      category: "Cosmetics"
    });
    await newProduct.save();
    console.log("Product added successfully!");
    mongoose.connection.close();
  })
  .catch(err => console.log(err));
