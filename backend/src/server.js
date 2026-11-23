import "dotenv/config"; // loads the values from .env into process.env
import express from "express";
import cors from "cors";
import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import opportunityRoutes from "./routes/opportunityRoutes.js";
import savedRoutes from "./routes/savedRoutes.js";

const app = express();

// Middleware: code that runs on every request before our routes
app.use(cors({ origin: process.env.CLIENT_URL })); // only allow our React app
app.use(express.json());                            // lets us read JSON sent by the frontend
app.use("/api/admin", adminRoutes);                // all routes in adminRoutes will be prefixed with /api/admin
app.use("/api/auth", authRoutes);                  // all routes in authRoutes will be prefixed with /api/auth
app.use("/api/opportunities", opportunityRoutes);  // all routes in opportunityRoutes will be prefixed with /api/opportunities
app.use("/api/saved", savedRoutes);                // all routes in savedRoutes will be prefixed with /api/saved
// A simple test route to check the server is alive
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", app: "GLOBENTRA API" });
});

const PORT = process.env.PORT || 5000;

// Connect to the database first, then start listening
connectDB().then(() => {
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
});