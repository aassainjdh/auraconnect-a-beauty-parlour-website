const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema(
    {
        fullName: {
            type: String,
            required: true,
            trim: true,
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },
        phone: {
            type: String,
            trim: true,
            sparse: true,
        },
        address: {
            type: String,
            default: "",
        },
        password: {
            type: String,
        },
        googleId: {
            type: String,
            unique: true,
            sparse: true,
        },
        authProvider: {
            type: String,
            enum: ["local", "google"],
            default: "local",
        },
        role: {
            type: String,
            default: "user", // Default role is user
        },
        gender: {
            type: String,
            enum: ["male", "female", "other"],
            default: "other",
        },
    },
    { timestamps: true }
);

module.exports = mongoose.model("User", UserSchema);
