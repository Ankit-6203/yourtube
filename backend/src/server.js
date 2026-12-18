
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");

require("dotenv").config();

// Import routes
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const videoRoutes = require("./routes/videoRoutes");
const planRoutes = require("./routes/planRoutes");
const commentRoutes = require("./routes/commentRoutes");
const adminCommentRoutes = require("./routes/adminCommentRoutes");
const adminRoutes = require("./routes/adminRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const downloadRoutes = require("./routes/downloadRoutes");
const paymentRoutes = require("./routes/paymentRoutes");

// Database connection
const db = require("./config/db");

const app = express();

// Security headers
app.use(
  helmet({
    crossOriginResourcePolicy: {
      policy: "cross-origin"
    }
  })
);

// CORS configuration
app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "http://localhost:5174"
    ],
    credentials: true
  })
);

// Preserve the original body for Razorpay webhook signature verification.
app.use(
  "/api/payments/webhook",
  express.raw({ type: "application/json" })
);

// Parse normal JSON requests
app.use(express.json());

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/videos", videoRoutes);
app.use("/api/plans", planRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/admin/comments", adminCommentRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/downloads", downloadRoutes);
app.use("/api/payments", paymentRoutes);

// Backend welcome route
app.get("/", (req, res) => {
  res.json({
    message: "Welcome to Yourtube Backend!"
  });
});

// Database health check
app.get("/api/health", async (req, res) => {
  try {
    await db.query("SELECT 1");

    res.json({
      server: "Running",
      database: "Connected"
    });
  } catch (error) {
    console.error(error.message);

    res.status(500).json({
      server: "Running",
      database: "Disconnected"
    });
  }
});

// Backend port
const PORT = process.env.PORT || 5001;

app.listen(PORT, () => {
  console.log(`Yourtube backend running on port ${PORT}`);
});
