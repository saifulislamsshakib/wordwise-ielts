import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import connectDB from "./config/db.js";
import vocabRoutes from "./routes/vocabRoutes.js";

dotenv.config();
connectDB();

const app = express();

// Middleware
app.use(
  cors({
    origin: "https://frontend-tan-five-22.vercel.app",
    credentials: true,
  }),
);
app.use(express.json());

// Routes
app.use("/api/vocabulary", vocabRoutes);

app.get("/", (req, res) => {
  res.send("WordWise IELTS API is running...");
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
