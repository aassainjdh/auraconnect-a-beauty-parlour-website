const mongoose = require("mongoose");

const contactMessageSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: false }, // Link message to a user
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, required: true },
    message: { type: String, required: true },
    reply: { type: String, default: null }, // Admin reply
    repliedAt: { type: Date, default: null }, // Timestamp of reply
    createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("ContactMessage", contactMessageSchema);
