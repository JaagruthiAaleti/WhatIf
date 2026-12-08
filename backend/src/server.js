import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { db } from "./db.js";
import { runPlanner } from "./orchestrator.js";

const app = express();
const port = Number(process.env.PORT || 5000);
if (!process.env.JWT_SECRET) console.warn("WARNING: JWT_SECRET is not set. Set it before deployment.");

app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_ORIGIN?.split(",") || "http://localhost:5173" }));
app.use(express.json({ limit: "1mb" }));
app.use("/api", rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: true, legacyHeaders: false }));

app.get("/api/health", (_req, res) => res.json({ status: "ok", service: "whatif-ai-api" }));

const authSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(8).max(128)
});

app.post("/api/auth/register", async (req, res) => {
  const parsed = authSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
  try {
    const hash = await bcrypt.hash(parsed.data.password, 12);
    const result = db.prepare("INSERT INTO users (email, password_hash) VALUES (?, ?)").run(parsed.data.email.toLowerCase(), hash);
    const token = jwt.sign({ sub: result.lastInsertRowid, email: parsed.data.email }, process.env.JWT_SECRET || "dev-only-change-me", { expiresIn: "7d" });
    res.status(201).json({ token, user: { id: result.lastInsertRowid, email: parsed.data.email } });
  } catch (error) {
    if (String(error.message).includes("UNIQUE")) return res.status(409).json({ error: "An account with this email already exists." });
    res.status(500).json({ error: "Could not create account." });
  }
});

app.post("/api/auth/login", async (req, res) => {
  const parsed = authSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(parsed.data.email.toLowerCase());
  if (!user || !(await bcrypt.compare(parsed.data.password, user.password_hash))) {
    return res.status(401).json({ error: "Invalid email or password." });
  }
  const token = jwt.sign({ sub: user.id, email: user.email }, process.env.JWT_SECRET || "dev-only-change-me", { expiresIn: "7d" });
  res.json({ token, user: { id: user.id, email: user.email } });
});

const planSchema = z.object({
  goal: z.string().min(5).max(2000),
  startLocation: z.string().min(3).max(300),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  priority: z.enum(["min_travel", "finish_early", "balanced"]).default("min_travel"),
  activitiesText: z.string().max(3000).optional().default("")
});

app.post("/api/plan", async (req, res) => {
  const parsed = planSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
  try {
    const result = await runPlanner(parsed.data);
    res.json(result);
  } catch (error) {
    console.error("Planning failed:", error);
    res.status(422).json({ error: error.message || "Planning failed.", trace: error.trace || [] });
  }
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Unexpected server error." });
});

app.listen(port, () => console.log(`WhatIf AI API running at http://localhost:${port}`));
