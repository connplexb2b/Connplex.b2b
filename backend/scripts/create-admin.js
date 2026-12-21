import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import Admin from "../models/Admin.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "..", ".env") });

const BCRYPT_COST = 12;

async function main() {
  const [, , rawUsername, rawPassword] = process.argv;

  if (!rawUsername || !rawPassword) {
    console.error("Usage: node scripts/create-admin.js <username> <password>");
    process.exit(1);
  }

  const username = String(rawUsername).trim().toLowerCase();
  const password = String(rawPassword);

  if (!username) {
    console.error("Error: username cannot be empty.");
    process.exit(1);
  }

  if (password.length < 8) {
    console.error("Error: password must be at least 8 characters long.");
    process.exit(1);
  }

  const mongoURI = process.env.MONGO_URI;
  if (!mongoURI) {
    console.error("Error: MONGO_URI environment variable is required.");
    process.exit(1);
  }

  await mongoose.connect(mongoURI, {
    autoIndex: true,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
  });

  try {
    const existing = await Admin.findOne({ username }).select("_id").lean();
    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

    await Admin.findOneAndUpdate(
      { username },
      {
        $set: {
          passwordHash,
          role: "admin",
          active: true,
        },
      },
      { upsert: true, new: true, runValidators: true }
    );

    console.log(
      `Admin account "${username}" ${existing ? "updated" : "created"} successfully (bcrypt cost ${BCRYPT_COST}).`
    );
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error(`Failed to create/update admin: ${err.message}`);
  process.exit(1);
});
