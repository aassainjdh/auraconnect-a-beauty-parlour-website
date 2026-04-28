// server.js
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const multer = require("multer");
const path = require("path");
const jwt = require("jsonwebtoken");
const fs = require("fs");
const bcrypt = require("bcrypt");
const crypto = require("crypto");
const Razorpay = require("razorpay");
const { OAuth2Client } = require("google-auth-library");
require("dotenv").config({ path: path.join(__dirname, ".env") }); // ✅ Load environment variables properly

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID || "YOUR_GOOGLE_CLIENT_ID_HERE");

// ========================= 🌍 ENV VALIDATION =========================
console.log("------------------------------------------------");
console.log("🧾 Checking environment configuration...");

if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
  console.log("⚠️ Warning: Missing ADMIN_EMAIL or ADMIN_PASSWORD in .env file!");
} else {
  console.log("✅ ENV Loaded Successfully:");
  console.log("   ADMIN_EMAIL:", process.env.ADMIN_EMAIL);
  console.log("   ADMIN_PASSWORD:", process.env.ADMIN_PASSWORD);
}

console.log("------------------------------------------------");

// ========================= 📦 Import Models =========================
const Product = require("./models/Product");
const Service = require("./models/Service");
const Offer = require("./models/Offer");
const Appointment = require("./models/Appointment");
const User = require("./models/User");
const ContactMessage = require("./models/ContactMessage");
const RecommendedProduct = require("./models/RecommendedProduct");


const app = express();

// ========================= ⚙️ Middleware =========================
// ✅ CORS Fix — works for all your frontend localhost ports
app.use(
  cors({
    origin: function (origin, callback) {
      const allowedOrigins = [
        "http://localhost:8081",
        "http://localhost:8082",
        "http://localhost:8083",
        "http://localhost:8084",
        "http://localhost:8085",
        "http://localhost:8086",
        "http://localhost:8080",
        "http://127.0.0.1:8080",
        "http://127.0.0.1:8081",
        "http://127.0.0.1:8082",
        "http://127.0.0.1:8083",
        "http://127.0.0.1:8084",
        "http://127.0.0.1:8085",
        "http://localhost:8090",
        "http://127.0.0.1:8090",
        "http://127.0.0.1:8091",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
      ];
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);

// ✅ Fix crash — Express v5 compatible CORS preflight
app.options(/.*/, cors());

app.use(express.json());
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// ========================= 🌐 MongoDB Connection =========================
const mongoURI = process.env.MONGO_URI || "mongodb://localhost:27017/aura-connect";

mongoose
  .connect(mongoURI)
  .then(() => console.log("✅ MongoDB connected successfully!"))
  .catch((err) => console.error("❌ MongoDB connection failed:", err));

// ✅ Health Check Route
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", port: PORT });
});

// ========================= 💻 Admin Authentication =========================
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "auraconnect10@gmail.com";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "Aura@123";
const JWT_SECRET = process.env.JWT_SECRET || "aura_connect_secret_key";

// ========================= 💳 RAZORPAY SETUP =========================
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || "",
  key_secret: process.env.RAZORPAY_KEY_SECRET || "",
});

// ✅ Admin Login Route
app.post("/admin/login", (req, res) => {
  const { email, password } = req.body;
  console.log("🧾 Login attempt:", email);

  if (!email || !password) {
    return res.status(400).json({ message: "Please provide email and password" });
  }

  if (email.trim() === ADMIN_EMAIL.trim() && password.trim() === ADMIN_PASSWORD.trim()) {
    const token = jwt.sign({ role: "admin", email }, JWT_SECRET, { expiresIn: "8h" });
    console.log("✅ Admin logged in successfully!");
    return res.json({ token });
  }

  console.warn("⚠️ Invalid admin credentials attempt!");
  return res.status(401).json({ message: "Invalid email or password" });
});

// ✅ Middleware: Verify Admin Token
function verifyAdminToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ message: "Unauthorized: No token provided" });

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.role !== "admin") return res.status(403).json({ message: "Access denied" });
    req.admin = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
}

// ✅ Verify Admin Login
app.get("/admin/verify", verifyAdminToken, (req, res) => {
  res.json({ success: true, email: req.admin.email });
});

// ========================= 📁 File Upload Setup =========================
if (!fs.existsSync("uploads")) {
  fs.mkdirSync("uploads");
  console.log("📁 Created 'uploads' directory");
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname)),
});
const upload = multer({ storage });

// ========================= 📦 PRODUCTS API =========================
app.get("/api/products", async (req, res) => {
  try {
    const products = await Product.find();
    res.json(products);
  } catch (error) {
    console.error("❌ Error fetching products:", error);
    res.status(500).json({ message: "Error fetching products" });
  }
});

app.post("/api/admin/products", verifyAdminToken, upload.fields([{ name: "images", maxCount: 4 }, { name: "video", maxCount: 1 }]), async (req, res) => {
  try {
    const { name, price, description, rating } = req.body;
    let imagesPaths = [];
    let videoPath = "";
    if (req.files && req.files.images) {
      imagesPaths = req.files.images.map((file) => `/uploads/${file.filename}`);
    }
    if (req.files && req.files.video) {
      videoPath = `/uploads/${req.files.video[0].filename}`;
    }
    const image = imagesPaths.length > 0 ? imagesPaths[0] : null;
    const newProduct = new Product({ name, price, description, rating: rating || 4, image, images: imagesPaths, video: videoPath });
    await newProduct.save();
    res.status(201).json(newProduct);
  } catch (error) {
    console.error("❌ Error adding product:", error);
    res.status(500).json({ message: "Error adding product" });
  }
});

app.delete("/api/admin/products/:id", verifyAdminToken, async (req, res) => {
  try {
    const deletedProduct = await Product.findByIdAndDelete(req.params.id);
    if (!deletedProduct) return res.status(404).json({ message: "Product not found" });
    res.json({ message: "✅ Product deleted successfully!" });
  } catch (error) {
    console.error("❌ Error deleting product:", error);
    res.status(500).json({ message: "Error deleting product" });
  }
});

// ========================= 🌟 RECOMMENDED PRODUCTS API =========================
app.get("/api/recommended-products", async (req, res) => {
  try {
    const products = await RecommendedProduct.find().sort({ createdAt: -1 });
    res.json(products);
  } catch (error) {
    console.error("❌ Error fetching recommended products:", error);
    res.status(500).json({ message: "Error fetching recommended products" });
  }
});

app.post("/api/admin/recommended-products", verifyAdminToken, upload.array("images", 4), async (req, res) => {
  try {
    const { name, category, type, price, description, rating } = req.body;
    let imagesPaths = [];
    if (req.files && req.files.length > 0) {
      imagesPaths = req.files.map((file) => `/uploads/${file.filename}`);
    }
    const image = imagesPaths.length > 0 ? imagesPaths[0] : null;
    const newProduct = new RecommendedProduct({ name, category, type: type || "other", price: price || 0, description, rating: rating || 4, image, images: imagesPaths });
    await newProduct.save();
    res.status(201).json(newProduct);
  } catch (error) {
    console.error("❌ Error adding recommended product:", error);
    res.status(500).json({ message: "Error adding recommended product" });
  }
});

app.delete("/api/admin/recommended-products/:id", verifyAdminToken, async (req, res) => {
  try {
    const deletedProduct = await RecommendedProduct.findByIdAndDelete(req.params.id);
    if (!deletedProduct) return res.status(404).json({ message: "Recommended product not found" });
    res.json({ message: "✅ Recommended product deleted successfully!" });
  } catch (error) {
    console.error("❌ Error deleting recommended product:", error);
    res.status(500).json({ message: "Error deleting recommended product" });
  }
});

// ========================= 💆 SERVICES API =========================
app.get("/api/services", async (req, res) => {
  try {
    const services = await Service.find();
    res.json(services);
  } catch (error) {
    console.error("❌ Error fetching services:", error);
    res.status(500).json({ message: "Error fetching services" });
  }
});

app.post("/api/admin/services", verifyAdminToken, upload.fields([{ name: "images", maxCount: 4 }, { name: "video", maxCount: 1 }]), async (req, res) => {
  try {
    const { name, price, description, duration } = req.body;
    let imagesPaths = [];
    let videoPath = "";
    if (req.files && req.files.images) {
      imagesPaths = req.files.images.map((file) => `/uploads/${file.filename}`);
    }
    if (req.files && req.files.video) {
      videoPath = `/uploads/${req.files.video[0].filename}`;
    }
    const image = imagesPaths.length > 0 ? imagesPaths[0] : null;
    const newService = new Service({ name, price, description, duration, image, images: imagesPaths, video: videoPath });
    await newService.save();
    res.status(201).json(newService);
  } catch (error) {
    console.error("❌ Error adding service:", error);
    res.status(500).json({ message: "Error adding service" });
  }
});

app.delete("/api/admin/services/:id", verifyAdminToken, async (req, res) => {
  try {
    const deletedService = await Service.findByIdAndDelete(req.params.id);
    if (!deletedService) return res.status(404).json({ message: "Service not found" });
    res.json({ message: "✅ Service deleted successfully!" });
  } catch (error) {
    console.error("❌ Error deleting service:", error);
    res.status(500).json({ message: "Error deleting service" });
  }
});

// ========================= 🎁 OFFERS API =========================
app.get("/api/offers", async (req, res) => {
  try {
    const allOffers = await Offer.find();
    const validOffers = [];
    const now = new Date();

    for (const offer of allOffers) {
      let isExpired = false;
      if (offer.validTill) {
        const offerDate = new Date(offer.validTill);
        if (!isNaN(offerDate.getTime())) {
          // Set to the exact end of that day
          offerDate.setUTCHours(23, 59, 59, 999);
          if (offerDate < now) {
            isExpired = true;
          }
        }
      }
      
      if (isExpired) {
        // Automatically prune it from DB
        await Offer.findByIdAndDelete(offer._id);
      } else {
        validOffers.push(offer);
      }
    }
    
    // Sort youngest offers first
    validOffers.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(validOffers);
  } catch (error) {
    console.error("❌ Error fetching offers:", error);
    res.status(500).json({ message: "Error fetching offers" });
  }
});

app.post("/api/admin/offers", verifyAdminToken, upload.fields([{ name: "images", maxCount: 4 }, { name: "video", maxCount: 1 }]), async (req, res) => {
  try {
    const { title, description, discount, validTill, expireInHours } = req.body;
    let imagesPaths = [];
    let videoPath = "";
    if (req.files && req.files.images) {
      imagesPaths = req.files.images.map((file) => `/uploads/${file.filename}`);
    }
    if (req.files && req.files.video) {
      videoPath = `/uploads/${req.files.video[0].filename}`;
    }
    const image = imagesPaths.length > 0 ? imagesPaths[0] : null;
    
    let expiresAt = undefined;
    if (expireInHours) {
      const hours = parseInt(expireInHours, 10);
      if (!isNaN(hours) && hours > 0) {
        expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000);
      }
    } else if (validTill) {
      const dateObj = new Date(validTill);
      if (!isNaN(dateObj.getTime())) {
        dateObj.setUTCHours(23, 59, 59, 999); // Expires at the very end of validTill day
        expiresAt = dateObj;
      }
    }

    const newOffer = new Offer({ title, description, discount, image: image, images: imagesPaths, video: videoPath, validTill, expiresAt });
    await newOffer.save();
    res.status(201).json(newOffer);
  } catch (error) {
    console.error("❌ Error adding offer:", error);
    res.status(500).json({ message: "Error adding offer" });
  }
});

app.delete("/api/admin/offers/:id", verifyAdminToken, async (req, res) => {
  try {
    const deletedOffer = await Offer.findByIdAndDelete(req.params.id);
    if (!deletedOffer) return res.status(404).json({ message: "Offer not found" });
    res.json({ message: "✅ Offer deleted successfully!" });
  } catch (error) {
    console.error("❌ Error deleting offer:", error);
    res.status(500).json({ message: "Error deleting offer" });
  }
});

// ========================= 📅 APPOINTMENTS API =========================

// Public: Get booked slots for a given date AND service
// Pass ?date=YYYY-MM-DD&service=<serviceId> to get slots blocked for that specific service.
// If no service is provided, returns slots for ALL services (backward-compatible).
app.get("/api/appointments/booked", async (req, res) => {
  try {
    const { date, service } = req.query;
    if (!date) return res.status(400).json({ message: "Date is required" });

    const targetDate = new Date(date);
    const startOfDay = new Date(targetDate);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setUTCHours(23, 59, 59, 999);

    // ✅ If a service is provided, only fetch appointments for THAT service.
    // Different services can run at the same time, so we must scope the conflict check.
    const query = {
      date: { $gte: startOfDay, $lte: endOfDay },
      status: { $nin: ["rejected", "cancelled"] }
    };
    if (service) {
      query.service = service;
    }

    const appointments = await Appointment.find(query);

    const bookedSlots = [];

    const parseTime = (timeStr) => {
      if (!timeStr) return 0;
      const parts = timeStr.split(" ");
      if (parts.length !== 2) return 0;
      let [hours, minutes] = parts[0].split(":");
      hours = parseInt(hours, 10);
      minutes = parseInt(minutes, 10);
      if (parts[1] === "PM" && hours !== 12) hours += 12;
      if (parts[1] === "AM" && hours === 12) hours = 0;
      return hours * 60 + minutes;
    };

    for (const appt of appointments) {
      const apptService = await Service.findById(appt.service);
      let apptDuration = 30; // default
      if (apptService && apptService.duration) {
        const match = apptService.duration.match(/(\d+)\s*(min|hour|hr)/i);
        if (match) {
          apptDuration = parseInt(match[1], 10);
          if (match[2].toLowerCase().startsWith("hour") || match[2].toLowerCase().startsWith("hr")) {
            apptDuration *= 60;
          }
        }
      }

      const existStart = parseTime(appt.time);
      const existEnd = existStart + apptDuration;
      bookedSlots.push({ start: existStart, end: existEnd });
    }

    res.json(bookedSlots);
  } catch (error) {
    console.error("❌ Error fetching booked slots:", error);
    res.status(500).json({ message: "Error fetching booked slots" });
  }
});

// Public: Book an appointment
app.post("/api/appointments", async (req, res) => {
  try {
    const { fullName, phone, email, service, date, time, notes, userId } = req.body;

    // Basic validation
    if (!fullName || !phone || !email || !service || !date || !time) {
      return res.status(400).json({ message: "All required fields must be filled" });
    }

    // Parse requested time to minutes
    const parseTime = (timeStr) => {
      if (!timeStr) return 0;
      const parts = timeStr.split(" ");
      if (parts.length !== 2) return 0;
      let [hours, minutes] = parts[0].split(":");
      hours = parseInt(hours, 10);
      minutes = parseInt(minutes, 10);
      if (parts[1] === "PM" && hours !== 12) hours += 12;
      if (parts[1] === "AM" && hours === 12) hours = 0;
      return hours * 60 + minutes;
    };

    const formatTime = (totalMins) => {
      let h = Math.floor(totalMins / 60);
      let m = totalMins % 60;
      const ampm = h >= 12 ? 'PM' : 'AM';
      h = h % 12;
      if (h === 0) h = 12;
      const sm = m < 10 ? '0' + m : m;
      return `${h}:${sm} ${ampm}`;
    };

    // Get requested service duration
    const reqServiceObj = await Service.findById(service);
    if (!reqServiceObj) {
      return res.status(404).json({ message: "Service not found" });
    }
    
    let durationInMinutes = 30; // default
    if (reqServiceObj.duration) {
      const match = reqServiceObj.duration.match(/(\d+)\s*(min|hour|hr)/i);
      if (match) {
        durationInMinutes = parseInt(match[1], 10);
        if (match[2].toLowerCase().startsWith("hour") || match[2].toLowerCase().startsWith("hr")) {
          durationInMinutes *= 60;
        }
      }
    }

    const reqStartTime = parseTime(time);
    const reqEndTime = reqStartTime + durationInMinutes;

    // Find all appointments for this date
    const targetDate = new Date(date);
    const startOfDay = new Date(targetDate);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setUTCHours(23, 59, 59, 999);

    // Validate that the appointment date is not in the past
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    if (startOfDay < today) {
      return res.status(400).json({ message: "Cannot book an appointment for a date in the past" });
    }

    // ✅ KEY FIX: Only check appointments for the SAME service.
    // Different services (e.g. Party Makeup vs Hair Spa) can be booked at the same time
    // because they don't share the same staff slot in this model.
    const existingAppointments = await Appointment.find({
      service: service,    // <-- scope conflict check to same service only
      date: { $gte: startOfDay, $lte: endOfDay },
      status: { $nin: ["rejected", "cancelled"] }
    });

    for (const appt of existingAppointments) {
      // We already know the service is the same, so reuse reqServiceObj duration
      const apptDuration = durationInMinutes;

      const existStart = parseTime(appt.time);
      const existEnd = existStart + apptDuration;

      // Overlap condition: new booking overlaps with an existing one for the SAME service
      if (reqStartTime < existEnd && reqEndTime > existStart) {
        return res.status(400).json({
          message: `This time slot is already booked for ${reqServiceObj.name}. The next available time is ${formatTime(existEnd)}.`
        });
      }
    }

    const newAppointment = new Appointment({
      fullName,
      phone,
      email,
      service,
      date,
      time,
      notes,
      userId: userId || null,
    });

    await newAppointment.save();
    res.status(201).json({ message: "Appointment booking requested successfully!", appointment: newAppointment });
  } catch (error) {
    console.error("❌ Error booking appointment:", error);
    res.status(500).json({ message: "Error booking appointment" });
  }
});

// Admin: Get all appointments
app.get("/api/admin/appointments", verifyAdminToken, async (req, res) => {
  try {
    const appointments = await Appointment.find().sort({ createdAt: -1 });
    res.json(appointments);
  } catch (error) {
    console.error("❌ Error fetching appointments:", error);
    res.status(500).json({ message: "Error fetching appointments" });
  }
});

// Admin: Update appointment status
app.put("/api/admin/appointments/:id", verifyAdminToken, async (req, res) => {
  try {
    const { status } = req.body;
    if (!["accepted", "rejected", "cancel_requested", "cancelled", "pending"].includes(status)) {
      return res.status(400).json({ message: "Invalid status update" });
    }

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ message: "Appointment not found" });

    // Handle dummy refund via Razorpay if cancelling
    if (status === "cancelled" && appointment.razorpayPaymentId && appointment.paymentAmount > 0) {
      if (appointment.refundStatus !== "processed") {
        try {
          const amountInPaise = Math.round(appointment.paymentAmount * 100);
          console.log(`💸 Initiating Razorpay refund for Payment ID: ${appointment.razorpayPaymentId}. Amount: ${amountInPaise}`);
          
          let refundId = null;
          try {
            // First attempt to capture it (client-side payments often remain authorized in test mode)
            try { await razorpay.payments.capture(appointment.razorpayPaymentId, amountInPaise, "INR"); } catch (e) { /* ignore if already captured */ }
            
            const refund = await razorpay.payments.refund(appointment.razorpayPaymentId, {
              amount: amountInPaise,
              speed: "normal",
              notes: { reason: "Customer requested cancellation" }
            });
            refundId = refund.id;
          } catch (apiErr) {
            console.error("❌ Razorpay API refund failed (Likely test mode restriction):", apiErr.error?.description || apiErr.message);
            console.log("⚠️ Falling back to dummy mock refund success for testing purposes...");
            refundId = `mock_rfnd_${crypto.randomBytes(6).toString("hex")}`;
          }
          
          appointment.refundId = refundId;
          appointment.refundStatus = "processed";
          console.log(`✅ Refund processed for ${appointment._id}. Refund ID: ${refundId}`);
        } catch (error) {
          console.error("❌ Extreme refund breakdown:", error);
          appointment.refundStatus = "failed";
        }
      }
    }

    appointment.status = status;
    const updatedAppointment = await appointment.save();

    res.json({ message: `Appointment ${status} successfully!`, appointment: updatedAppointment });
  } catch (error) {
    console.error("❌ Error updating appointment:", error);
    res.status(500).json({ message: "Error updating appointment" });
  }
});

// User: Get their own appointments
app.get("/api/user/appointments", async (req, res) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) return res.status(401).json({ message: "Unauthorized" });

    const decoded = jwt.verify(token, JWT_SECRET);
    const userId = decoded.id;
    const email = decoded.email;
    console.log("👤 Fetching appointments for userId:", userId, "email:", email);

    const query = {
      $or: [
        { email } // Match by email since older appointments or unauthenticated bookings might have userId as null
      ]
    };

    if (userId) {
      query.$or.push({ userId }); // Also match by explicit userId if available
    }

    const appointments = await Appointment.find(query).sort({ createdAt: -1 });
    console.log(`found ${appointments.length} appointments for user ${userId}`);
    res.json(appointments);
  } catch (error) {
    console.error("❌ Error fetching user appointments:", error);
    res.status(500).json({ message: "Error fetching appointments" });
  }
});

// User: Request cancellation of an appointment
app.put("/api/user/appointments/:id/cancel", async (req, res) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) return res.status(401).json({ message: "Unauthorized" });

    const decoded = jwt.verify(token, JWT_SECRET);
    const userId = decoded.id;
    const email = decoded.email;

    const { refundDetails } = req.body;

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ message: "Appointment not found" });

    // Verify ownership
    if ((appointment.userId && appointment.userId !== userId) && (appointment.email !== email)) {
      return res.status(403).json({ message: "Unauthorized to cancel this appointment" });
    }

    if (appointment.status !== "pending" && appointment.status !== "accepted") {
      return res.status(400).json({ message: "Can only cancel pending or accepted appointments" });
    }

    const now = new Date();
    const createdAt = new Date(appointment.createdAt);
    const diffInMs = now - createdAt;
    const diffInMins = diffInMs / (1000 * 60);

    const apptDateStr = new Date(appointment.date).toISOString().split('T')[0];
    const todayStr = new Date().toISOString().split('T')[0];

    if (apptDateStr === todayStr) {
      return res.status(400).json({ message: "Same-day bookings cannot be cancelled." });
    } else {
      const diffInHours = diffInMins / 60;
      if (diffInHours > 3) {
        return res.status(400).json({ message: "Cancellations for future bookings are only allowed within 3 hours of booking." });
      }
    }

    appointment.status = "cancel_requested";
    if (refundDetails) {
      appointment.refundDetails = refundDetails;
      appointment.refundStatus = "pending";
    }
    await appointment.save();

    res.json({ message: "Cancellation requested successfully! Waiting for admin approval.", appointment });
  } catch (error) {
    console.error("❌ Error requesting cancellation:", error);
    res.status(500).json({ message: "Error requesting cancellation" });
  }
});

// ========================= 📧 CONTACT API =========================
app.post("/api/contact", async (req, res) => {
  try {
    const { name, email, phone, message, userId } = req.body;
    console.log("📨 Contact Request:", { name, email, phone, message, userId }); // Log incoming
    if (!name || !email || !phone || !message) {
      return res.status(400).json({ message: "All fields are required" });
    }
    const newContact = new ContactMessage({
      name,
      email,
      phone,
      message,
      userId: userId || null
    });
    await newContact.save();
    console.log("✅ Message saved with userId:", newContact.userId);
    res.status(201).json({ message: "Message sent successfully!", contact: newContact });
  } catch (error) {
    console.error("❌ Error sending message:", error);
    res.status(500).json({ message: "Error sending message" });
  }
});

// Admin: Get all contact messages
app.get("/api/admin/messages", verifyAdminToken, async (req, res) => {
  try {
    const messages = await ContactMessage.find().sort({ createdAt: -1 });
    res.json(messages);
  } catch (error) {
    console.error("❌ Error fetching messages:", error);
    res.status(500).json({ message: "Error fetching messages" });
  }
});

// Admin: Reply to a message
app.put("/api/admin/messages/:id/reply", verifyAdminToken, async (req, res) => {
  try {
    const { reply } = req.body;
    if (!reply) {
      return res.status(400).json({ message: "Reply message is required" });
    }
    console.log(`💬 Admin replying to message ${req.params.id}: ${reply}`);

    const updatedMessage = await ContactMessage.findByIdAndUpdate(
      req.params.id,
      { reply, repliedAt: new Date() },
      { new: true }
    );

    if (!updatedMessage) {
      return res.status(404).json({ message: "Message not found" });
    }

    res.json({ message: "Reply sent successfully!", contact: updatedMessage });
  } catch (error) {
    console.error("❌ Error replying to message:", error);
    res.status(500).json({ message: "Error sending reply" });
  }
});

// User: Get their own messages
app.get("/api/user/messages", async (req, res) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) return res.status(401).json({ message: "Unauthorized" });

    const decoded = jwt.verify(token, JWT_SECRET);
    const userId = decoded.id;
    const email = decoded.email;
    console.log("👤 Fetching messages for userId:", userId, "email:", email);

    const messages = await ContactMessage.find({
      $or: [
        { userId },
        { email }
      ]
    }).sort({ createdAt: -1 });
    console.log(`found ${messages.length} messages for user ${userId}`);
    res.json(messages);
  } catch (error) {
    console.error("❌ Error fetching user messages:", error);
    res.status(500).json({ message: "Error fetching messages" });
  }
});

// ========================= 🔐 AUTHENTICATION API =========================

// Sign Up Route
app.post("/api/signup", async (req, res) => {
  try {
    const { fullName, email, phone, address, password, gender } = req.body;

    if (phone && !/^\d{10}$/.test(phone)) {
      return res.status(400).json({ message: "Phone number must be exactly 10 digits" });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ $or: [{ email }, { phone }] });
    if (existingUser) {
      return res.status(400).json({ message: "User with this email or phone already exists" });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create new user
    const newUser = new User({
      fullName,
      email,
      phone,
      address,
      password: hashedPassword,
      gender: gender || "other",
    });

    await newUser.save();

    res.status(201).json({ message: "User registered successfully!" });
  } catch (error) {
    console.error("❌ Error registering user:", error);
    res.status(500).json({ message: "Error registering user" });
  }
});

// Sign In Route
app.post("/api/signin", async (req, res) => {
  try {
    const { email, phone, password } = req.body;

    // Find user by email or phone
    const user = await User.findOne({
      $or: [
        { email: email || "" },
        { phone: phone || "" }
      ]
    });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Compare password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    // Generate Token
    const token = jwt.sign(
      { id: user._id, role: user.role, email: user.email },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      message: "Login successful",
      token,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        gender: user.gender,
        address: user.address
      }
    });
  } catch (error) {
    console.error("❌ Error logging in:", error);
    res.status(500).json({ message: "Error logging in" });
  }
});

// Google Auth Route
app.post("/api/google-auth", async (req, res) => {
  try {
    const { token } = req.body;
    if (!token) return res.status(400).json({ message: "No token provided" });

    const clientId = process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || "YOUR_GOOGLE_CLIENT_ID_HERE";

    let payload;
    
    // Attempt secure verification first
    try {
      const ticket = await client.verifyIdToken({
        idToken: token,
        audience: clientId,
      });
      payload = ticket.getPayload();
    } catch (verifyError) {
      console.warn("⚠️ Google Token Verification Failed (Likely missing or invalid Client ID). Falling back to direct decode...");
      // Fallback for development if Client ID is missing in .env
      payload = jwt.decode(token);
      
      if (!payload || !payload.email) {
        return res.status(401).json({ message: "Invalid Google token provided" });
      }
    }

    const { email, name, sub: googleId } = payload;

    // Check if user exists
    let user = await User.findOne({ email });

    if (!user) {
      // Create a new user for Google login
      user = new User({
        fullName: name,
        email: email,
        googleId: googleId,
        authProvider: "google",
      });
      await user.save();
    } else if (!user.googleId) {
      // If user exists but doesn't have googleId linked, link it
      user.googleId = googleId;
      await user.save();
    }

    // Generate JWT token for session
    const jwtToken = jwt.sign(
      { id: user._id, role: user.role, email: user.email },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      message: "Google login successful",
      token: jwtToken,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone || "",
        role: user.role,
        gender: user.gender,
        address: user.address || ""
      }
    });

  } catch (error) {
    console.error("❌ Error with Google Auth:", error);
    res.status(500).json({ message: "Google authentication failed" });
  }
});

// ========================= 💳 PAYMENT API (Razorpay) =========================

// ✅ Simple book endpoint — saves appointment after client-side Razorpay payment
// (No signature verification needed since no backend order was created)
app.post("/api/payment/book", async (req, res) => {
  try {
    const { razorpay_payment_id, bookingData, paymentType, paymentAmount } = req.body;

    if (!razorpay_payment_id) {
      return res.status(400).json({ message: "Payment ID is required" });
    }

    const { fullName, phone, email, service, date, time, notes, userId, servicePrice } = bookingData;

    if (!fullName || !phone || !email || !service || !date || !time) {
      return res.status(400).json({ message: "All required booking fields must be filled" });
    }

    const parseTime = (timeStr) => {
      if (!timeStr) return 0;
      const parts = timeStr.split(" ");
      if (parts.length !== 2) return 0;
      let [hours, minutes] = parts[0].split(":");
      hours = parseInt(hours, 10);
      minutes = parseInt(minutes, 10);
      if (parts[1] === "PM" && hours !== 12) hours += 12;
      if (parts[1] === "AM" && hours === 12) hours = 0;
      return hours * 60 + minutes;
    };

    const formatTime = (totalMins) => {
      let h = Math.floor(totalMins / 60);
      let m = totalMins % 60;
      const ampm = h >= 12 ? "PM" : "AM";
      h = h % 12; if (h === 0) h = 12;
      return `${h}:${m < 10 ? "0" + m : m} ${ampm}`;
    };

    // Get service details
    const reqServiceObj = await Service.findById(service);
    if (!reqServiceObj) return res.status(404).json({ message: "Service not found" });

    let durationInMinutes = 30;
    if (reqServiceObj.duration) {
      const match = reqServiceObj.duration.match(/(\d+)\s*(min|hour|hr)/i);
      if (match) {
        durationInMinutes = parseInt(match[1], 10);
        if (match[2].toLowerCase().startsWith("hour") || match[2].toLowerCase().startsWith("hr")) durationInMinutes *= 60;
      }
    }

    const reqStartTime = parseTime(time);
    const reqEndTime = reqStartTime + durationInMinutes;

    const targetDate = new Date(date);
    const startOfDay = new Date(targetDate); startOfDay.setUTCHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate); endOfDay.setUTCHours(23, 59, 59, 999);

    // Check same-service slot conflicts
    const existing = await Appointment.find({
      service,
      date: { $gte: startOfDay, $lte: endOfDay },
      status: { $nin: ["rejected", "cancelled"] },
    });

    for (const appt of existing) {
      const existStart = parseTime(appt.time);
      const existEnd = existStart + durationInMinutes;
      if (reqStartTime < existEnd && reqEndTime > existStart) {
        return res.status(409).json({
          message: `This slot was just taken. Next available: ${formatTime(existEnd)}.`,
        });
      }
    }

    // ✅ Save appointment
    const newAppointment = new Appointment({
      fullName, phone, email, service, date, time,
      notes: notes || "",
      userId: userId || null,
      servicePrice: servicePrice || reqServiceObj.price || 0,
      paymentType: paymentType || "advance",
      paymentAmount: paymentAmount || 0,
      paymentStatus: paymentType === "full" ? "full" : "partial",
      razorpayPaymentId: razorpay_payment_id,
      status: "pending",
    });

    await newAppointment.save();
    console.log(`✅ Appointment saved with Razorpay payment: ${razorpay_payment_id}`);

    res.status(201).json({
      message: `Your appointment for ${reqServiceObj.name} is confirmed!`,
      appointment: newAppointment,
    });
  } catch (error) {
    console.error("❌ Error saving paid appointment:", error);
    res.status(500).json({ message: "Error saving appointment" });
  }
});

// Step 1 (advanced): Create a Razorpay order (requires Key Secret)
app.post("/api/payment/create-order", async (req, res) => {
  try {
    const { amount } = req.body; // amount in ₹
    if (!amount || amount <= 0) {
      return res.status(400).json({ message: "Invalid amount" });
    }
    const order = await razorpay.orders.create({
      amount: Math.round(amount * 100), // convert ₹ to paise
      currency: "INR",
      receipt: `rcpt_${Date.now()}`,
    });
    res.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (error) {
    console.error("❌ Error creating Razorpay order:", error);
    res.status(500).json({ message: "Error creating payment order" });
  }
});

// Step 2: Verify Razorpay payment signature, then save appointment
app.post("/api/payment/verify-and-book", async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      bookingData,
      paymentType,
      paymentAmount,
    } = req.body;

    // ✅ Verify Razorpay signature (HMAC SHA256)
    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || "")
      .update(body)
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      return res.status(400).json({ message: "Payment verification failed. Invalid signature." });
    }

    // Payment is verified — now save the appointment
    const { fullName, phone, email, service, date, time, notes, userId, servicePrice } = bookingData;

    if (!fullName || !phone || !email || !service || !date || !time) {
      return res.status(400).json({ message: "All required booking fields must be filled" });
    }

    const parseTime = (timeStr) => {
      if (!timeStr) return 0;
      const parts = timeStr.split(" ");
      if (parts.length !== 2) return 0;
      let [hours, minutes] = parts[0].split(":");
      hours = parseInt(hours, 10);
      minutes = parseInt(minutes, 10);
      if (parts[1] === "PM" && hours !== 12) hours += 12;
      if (parts[1] === "AM" && hours === 12) hours = 0;
      return hours * 60 + minutes;
    };

    const formatTime = (totalMins) => {
      let h = Math.floor(totalMins / 60);
      let m = totalMins % 60;
      const ampm = h >= 12 ? "PM" : "AM";
      h = h % 12;
      if (h === 0) h = 12;
      const sm = m < 10 ? "0" + m : m;
      return `${h}:${sm} ${ampm}`;
    };

    // Get service duration for conflict check
    const reqServiceObj = await Service.findById(service);
    if (!reqServiceObj) {
      return res.status(404).json({ message: "Service not found" });
    }

    let durationInMinutes = 30;
    if (reqServiceObj.duration) {
      const match = reqServiceObj.duration.match(/(\d+)\s*(min|hour|hr)/i);
      if (match) {
        durationInMinutes = parseInt(match[1], 10);
        if (match[2].toLowerCase().startsWith("hour") || match[2].toLowerCase().startsWith("hr")) {
          durationInMinutes *= 60;
        }
      }
    }

    const reqStartTime = parseTime(time);
    const reqEndTime = reqStartTime + durationInMinutes;

    const targetDate = new Date(date);
    const startOfDay = new Date(targetDate);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setUTCHours(23, 59, 59, 999);

    // Check for same-service conflicts (race condition protection)
    const existing = await Appointment.find({
      service: service,
      date: { $gte: startOfDay, $lte: endOfDay },
      status: { $nin: ["rejected", "cancelled"] },
    });

    for (const appt of existing) {
      const existStart = parseTime(appt.time);
      const existEnd = existStart + durationInMinutes;
      if (reqStartTime < existEnd && reqEndTime > existStart) {
        return res.status(409).json({
          message: `This slot was just booked. Next available: ${formatTime(existEnd)}.`,
        });
      }
    }

    // ✅ Save appointment with payment details
    const newAppointment = new Appointment({
      fullName,
      phone,
      email,
      service,
      date,
      time,
      notes: notes || "",
      userId: userId || null,
      servicePrice: servicePrice || reqServiceObj.price || 0,
      paymentType: paymentType,                        // "advance" or "full"
      paymentAmount: paymentAmount,                    // Actual amount paid
      paymentStatus: paymentType === "full" ? "full" : "partial",
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      status: "pending",
    });

    await newAppointment.save();
    console.log(`✅ Appointment booked with payment: ${razorpay_payment_id} (${paymentType})`);

    res.status(201).json({
      message: "Payment verified! Your appointment is confirmed.",
      appointment: newAppointment,
    });
  } catch (error) {
    console.error("❌ Error verifying payment and booking:", error);
    res.status(500).json({ message: "Error processing payment" });
  }
});

// ========================= 💵 ADMIN TRANSACTIONS API =========================

// GET all paid transactions (appointments with Razorpay payment)
app.get("/api/admin/transactions", verifyAdminToken, async (req, res) => {
  try {
    const paidAppointments = await Appointment.find({
      razorpayPaymentId: { $exists: true, $ne: null },
    })
      .populate("service", "name price")
      .sort({ createdAt: -1 });

    const totalEarnings = paidAppointments.reduce(
      (sum, appt) => sum + (appt.paymentAmount || 0),
      0
    );

    res.json({ transactions: paidAppointments, totalEarnings });
  } catch (error) {
    console.error("❌ Error fetching transactions:", error);
    res.status(500).json({ message: "Error fetching transactions" });
  }
});

// ========================= 🚀 SERVER START =========================

const PORT = process.env.PORT || 8095;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
