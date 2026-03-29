import { Router, type Response } from "express";
import { pool } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth";

const servicesRouter = Router();

servicesRouter.get("/services", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const result = await pool.query(
      "SELECT * FROM services WHERE user_id = $1 ORDER BY name ASC",
      [req.userId]
    );
    res.json({ success: true, services: result.rows });
  } catch {
    res.status(500).json({ success: false, error: "Failed to fetch services" });
  }
});

servicesRouter.post("/services", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { name, default_rate } = req.body;
    if (!name) {
      res.status(400).json({ success: false, error: "Name is required" });
      return;
    }
    const result = await pool.query(
      "INSERT INTO services (user_id, name, default_rate) VALUES ($1, $2, $3) RETURNING *",
      [req.userId, name, default_rate || 0]
    );
    res.status(201).json({ success: true, service: result.rows[0] });
  } catch {
    res.status(500).json({ success: false, error: "Failed to create service" });
  }
});

servicesRouter.put("/services/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { name, default_rate } = req.body;
    const result = await pool.query(
      `UPDATE services SET name = COALESCE($1, name), default_rate = COALESCE($2, default_rate)
       WHERE id = $3 AND user_id = $4 RETURNING *`,
      [name, default_rate, req.params.id, req.userId]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: "Service not found" });
      return;
    }
    res.json({ success: true, service: result.rows[0] });
  } catch {
    res.status(500).json({ success: false, error: "Failed to update service" });
  }
});

servicesRouter.delete("/services/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const result = await pool.query(
      "DELETE FROM services WHERE id = $1 AND user_id = $2 RETURNING id",
      [req.params.id, req.userId]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: "Service not found" });
      return;
    }
    res.json({ success: true });
  } catch {
    res.status(500).json({ success: false, error: "Failed to delete service" });
  }
});

export default servicesRouter;
