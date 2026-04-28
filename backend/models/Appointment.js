const mongoose = require("mongoose");

const appointmentSchema = new mongoose.Schema({
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    email: { type: String, required: true },
    service: { type: String, required: true },
    date: { type: Date, required: true },
    time: { type: String, required: true },
    notes: { type: String },
    status: {
        type: String,
        enum: ["pending", "accepted", "rejected", "cancel_requested", "cancelled"],
        default: "pending"
    },
    userId: { type: String, default: null },
    createdAt: { type: Date, default: Date.now },

    // ✅ Payment fields
    servicePrice: { type: Number, default: 0 },         // Full price of the service
    paymentType: {
        type: String,
        enum: ["advance", "full"],
        default: "advance"
    },
    paymentAmount: { type: Number, default: 0 },        // Amount actually paid
    paymentStatus: {
        type: String,
        enum: ["pending", "partial", "full"],
        default: "pending"
    },
    razorpayOrderId: { type: String, default: null },
    razorpayPaymentId: { type: String, default: null },

    // ✅ Refund Trackers
    refundDetails: { type: String, default: "" },         // e.g. "Bank a/c: 1234, IFSC: ABCD0001"
    refundStatus: { 
        type: String, 
        enum: ["none", "pending", "processed", "failed"], 
        default: "none" 
    },
    refundId: { type: String, default: null },            // From Razorpay
});

module.exports = mongoose.model("Appointment", appointmentSchema);
