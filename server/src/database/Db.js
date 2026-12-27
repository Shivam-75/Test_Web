import mongoose from "mongoose";

let retryTimer = null;

const Db = async () => {
  const uri = process.env.MONGO_DB_URL?.trim();

  if (!uri) {
    console.warn(
      "⚠️  MONGO_DB_URL is not set in server/.env. Database-backed routes will return 503 until configured."
    );
    return false;
  }

  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 15000,
    });
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    console.log("📡 MongoDB Connected:", conn.connection.host);
    return true;
  } catch (err) {
    console.error("❌ MongoDB Connection Error:", err.message);
    if (!retryTimer) {
      retryTimer = setTimeout(() => {
        retryTimer = null;
        console.log("🔄 Retrying MongoDB connection...");
        Db();
      }, 5000);
    }
    return false;
  }
};

export const isDbConnected = () => mongoose.connection.readyState === 1;

export default Db;
