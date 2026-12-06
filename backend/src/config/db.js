import mongoose from "mongoose";

// Connects our app to MongoDB Atlas.
// "async/await" means: wait here until the connection finishes.
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    // The database NAME (never the address or password), so the logs show which one is in use.
    const name = mongoose.connection.name;
    console.log(`MongoDB connected (database: ${name})`);
    if (name === "test") {
      // A connection string without a database name silently uses "test": an empty database,
      // so nobody (not even the admin) can sign in.
      console.warn('Warning: MONGODB_URI has no database name, so MongoDB is using "test". Add it before the "?", e.g. ...mongodb.net/<database-name>?retryWrites=true');
    }
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1); // stop the app, because it cannot work without a database
  }
};

export default connectDB;