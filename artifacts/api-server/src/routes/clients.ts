import { Router, type Response } from "express";
import { pool } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth";

const clientsRouter = Router();

clientsRouter.get("/clients", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const result = await pool.query(
      "SELECT * FROM clients WHERE user_id = $1 ORDER BY name ASC",
      [req.userId]
    );
    res.json({ success: true, clients: result.rows });
  } catch {
    res.status(500).json({ success: false, error: "Failed to fetch clients" });
  }
});

clientsRouter.get("/clients/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const result = await pool.query(
      "SELECT * FROM clients WHERE id = $1 AND user_id = $2",
      [req.params.id, req.userId]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: "Client not found" });
      return;
    }
    res.json({ success: true, client: result.rows[0] });
  } catch {
    res.status(500).json({ success: false, error: "Failed to fetch client" });
  }
});

clientsRouter.post("/clients", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { name, address, phone, hourly_rate, travel_rate, latitude, longitude } = req.body;
    if (!name) {
      res.status(400).json({ success: false, error: "Name is required" });
      return;
    }
    const result = await pool.query(
      `INSERT INTO clients (user_id, name, address, phone, hourly_rate, travel_rate, latitude, longitude)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [req.userId, name, address || null, phone || null, hourly_rate || 0, travel_rate || 0, latitude || null, longitude || null]
    );
    res.status(201).json({ success: true, client: result.rows[0] });
  } catch {
    res.status(500).json({ success: false, error: "Failed to create client" });
  }
});

clientsRouter.put("/clients/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { name, address, phone, hourly_rate, travel_rate, latitude, longitude } = req.body;
    const result = await pool.query(
      `UPDATE clients SET name = COALESCE($1, name), address = $2, phone = $3, 
       hourly_rate = COALESCE($4, hourly_rate), travel_rate = COALESCE($5, travel_rate), 
       latitude = $6, longitude = $7, updated_at = now()
       WHERE id = $8 AND user_id = $9 RETURNING *`,
      [name, address, phone, hourly_rate, travel_rate, latitude, longitude, req.params.id, req.userId]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: "Client not found" });
      return;
    }
    res.json({ success: true, client: result.rows[0] });
  } catch {
    res.status(500).json({ success: false, error: "Failed to update client" });
  }
});

clientsRouter.delete("/clients/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const result = await pool.query(
      "DELETE FROM clients WHERE id = $1 AND user_id = $2 RETURNING id",
      [req.params.id, req.userId]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: "Client not found" });
      return;
    }
    res.json({ success: true });
  } catch {
    res.status(500).json({ success: false, error: "Failed to delete client" });
  }
});

export default clientsRouter;
