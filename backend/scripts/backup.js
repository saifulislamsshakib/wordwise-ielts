import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import mongoose from "mongoose";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// backend/.env লোড করা
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const { EJSON } = mongoose.mongo.BSON;

const runBackup = async () => {
    try {
        if (!process.env.MONGO_URI) {
            throw new Error("MONGO_URI is missing in backend/.env");
        }

        await mongoose.connect(process.env.MONGO_URI);
        const db = mongoose.connection.db;
        console.log(`Connected to database: ${db.databaseName}`);

        // তারিখ ও সময় অনুযায়ী ফোল্ডারের নাম (যেমন: backup-2026-12-24_20-25-00)
        const timestamp = new Date()
            .toISOString()
            .replace(/T/, "_")
            .replace(/:/g, "-")
            .slice(0, 19);

        const backupDir = path.resolve(__dirname, "../backups", `backup-${timestamp}`);
        fs.mkdirSync(backupDir, { recursive: true });

        // ডাটাবেসের সব collection এর লিস্ট নেওয়া
        const collections = await db.listCollections().toArray();

        for (const col of collections) {
            const name = col.name;
            const docs = await db.collection(name).find({}).toArray();

            // EJSON ব্যবহার করলে ObjectId এবং Date একদম হুবহু সেভ থাকে
            const ejsonText = EJSON.stringify(docs, null, 2, { relaxed: false });
            const filePath = path.join(backupDir, `${name}.json`);
            fs.writeFileSync(filePath, ejsonText, "utf-8");

            console.log(`Backed up "${name}": ${docs.length} documents`);
        }

        console.log(`\nBackup complete! Saved in:\n${backupDir}`);
    } catch (error) {
        console.error("Backup failed:", error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
};

runBackup();