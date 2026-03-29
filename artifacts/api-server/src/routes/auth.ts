import { Router, type Request, type Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool } from "@workspace/db";

const authRouter = Router();

const JWT_SECRET = process.env.SESSION_SECRET;
if (!JWT_SECRET) {
  console.error("[AUTH] FATAL: SESSION_SECRET environment variable is not set. Auth will not work.");
  process.exit(1);
}

authRouter.post("/auth/register", async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ success: false, error: "Email and password are required" });
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      res.status(400).json({ success: false, error: "Invalid email format" });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({ success: false, error: "Password must be at least 6 characters" });
      return;
    }

    const existing = await pool.query("SELECT id FROM users WHERE email = $1", [email.toLowerCase()]);
    if (existing.rows.length > 0) {
      res.status(409).json({ success: false, error: "An account with this email already exists" });
      return;
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const result = await pool.query(
      "INSERT INTO users (email, password_hash, subscription_tier) VALUES ($1, $2, 'free') RETURNING id, email, subscription_tier, subscription_start, subscription_end, created_at",
      [email.toLowerCase(), passwordHash]
    );

    const user = result.rows[0];
    const token = jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET, { expiresIn: "30d" });

    console.log(`[AUTH] User registered: ${user.email} (id: ${user.id})`);

    res.status(201).json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        subscription_tier: user.subscription_tier,
        subscription_start: user.subscription_start,
        subscription_end: user.subscription_end,
      },
      token,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[AUTH] Registration error:", message);
    res.status(500).json({ success: false, error: "Registration failed. Please try again." });
  }
});

authRouter.post("/auth/login", async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ success: false, error: "Email and password are required" });
      return;
    }

    const result = await pool.query("SELECT id, email, password_hash, subscription_tier, subscription_start, subscription_end FROM users WHERE email = $1", [email.toLowerCase()]);
    if (result.rows.length === 0) {
      res.status(401).json({ success: false, error: "Invalid email or password" });
      return;
    }

    const user = result.rows[0];
    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      res.status(401).json({ success: false, error: "Invalid email or password" });
      return;
    }

    const token = jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET, { expiresIn: "30d" });

    console.log(`[AUTH] User logged in: ${user.email} (id: ${user.id})`);

    res.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        subscription_tier: user.subscription_tier,
        subscription_start: user.subscription_start,
        subscription_end: user.subscription_end,
      },
      token,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[AUTH] Login error:", message);
    res.status(500).json({ success: false, error: "Login failed. Please try again." });
  }
});

authRouter.get("/auth/me", async (req: Request, res: Response) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({ success: false, error: "Not authenticated" });
      return;
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: number; email: string };

    const result = await pool.query("SELECT id, email, subscription_tier, subscription_start, subscription_end, created_at FROM users WHERE id = $1", [decoded.userId]);
    if (result.rows.length === 0) {
      res.status(401).json({ success: false, error: "User not found" });
      return;
    }

    const u = result.rows[0];
    res.json({
      success: true,
      user: {
        id: u.id,
        email: u.email,
        subscription_tier: u.subscription_tier,
        subscription_start: u.subscription_start,
        subscription_end: u.subscription_end,
      },
    });
  } catch {
    res.status(401).json({ success: false, error: "Invalid or expired token" });
  }
});

export default authRouter;
