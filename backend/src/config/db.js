import mongoose from "mongoose";

// Connects our app to MongoDB Atlas.
// "async/await" means: wait here until the connection finishes.
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("MongoDB connected");
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1); // stop the app, because it cannot work without a database
  }
};

export default connectDB;