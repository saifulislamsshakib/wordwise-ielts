import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import mongoose from "mongoose";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../.env") });

const { EJSON } = mongoose.mongo.BSON;

const getTargetBackupDir = (backupsRoot, folderArg) => {
    if (folderArg) {
        const chosen = path.resolve(backupsRoot, folderArg);
        if (!fs.existsSync(chosen)) {
            throw new Error(`Backup folder not found: ${chosen}`);
        }
        return chosen;
    }

    // কোনো ফোল্ডারের নাম না দিলে সবচেয়ে নতুন backup ফোল্ডার বেছে নেবে
    const folders = fs
        .readdirSync(backupsRoot, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && entry.name.startsWith("backup-"))
        .map((entry) => entry.name)
        .sort()
        .reverse();

    if (folders.length === 0) {
        throw new Error("No backup folders found in backend/backups/");
    }

    return path.join(backupsRoot, folders[0]);
};

const runRestore = async () => {
    try {
        if (!process.env.MONGO_URI) {
            throw new Error("MONGO_URI is missing in backend/.env");
        }

        const backupsRoot = path.resolve(__dirname, "../backups");
        const folderArg = process.argv[2]; // ঐচ্ছিক: নির্দিষ্ট ফোল্ডারের নাম
        const targetDir = getTargetBackupDir(backupsRoot, folderArg);

        console.log(`Restoring from: ${targetDir}`);

        await mongoose.connect(process.env.MONGO_URI);
        const db = mongoose.connection.db;

        const files = fs
            .readdirSync(targetDir)
            .filter((file) => file.endsWith(".json"));

        for (const file of files) {
            const collectionName = path.basename(file, ".json");
            const rawText = fs.readFileSync(path.join(targetDir, file), "utf-8");
            const docs = EJSON.parse(rawText);

            if (!Array.isArray(docs) || docs.length === 0) {
                console.log(`Skipped "${collectionName}": 0 documents`);
                continue;
            }

            const operations = docs.map((doc) => ({
                replaceOne: {
                    filter: { _id: doc._id },
                    replacement: doc,
                    upsert: true,
                },
            }));

            await db.collection(collectionName).bulkWrite(operations);
            console.log(`Restored "${collectionName}": ${docs.length} documents`);
        }

        console.log("\nRestore complete!");
    } catch (error) {
        console.error("Restore failed:", error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
};

runRestore();