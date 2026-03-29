import { Router, type Response } from "express";
import { pool } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth";

const timeEntriesRouter = Router();

timeEntriesRouter.get("/time-entries", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { client_id, start_date, end_date } = req.query;
    let query = "SELECT te.*, c.name as client_name, s.name as service_name FROM time_entries te LEFT JOIN clients c ON te.client_id = c.id LEFT JOIN services s ON te.service_id = s.id WHERE te.user_id = $1";
    const params: any[] = [req.userId];
    let paramIdx = 2;

    if (client_id) {
      query += ` AND te.client_id = $${paramIdx}`;
      params.push(client_id);
      paramIdx++;
    }
    if (start_date) {
      query += ` AND te.start_time >= $${paramIdx}`;
      params.push(start_date);
      paramIdx++;
    }
    if (end_date) {
      query += ` AND te.start_time <= $${paramIdx}`;
      params.push(end_date);
      paramIdx++;
    }

    query += " ORDER BY te.start_time DESC";

    const result = await pool.query(query, params);
    res.json({ success: true, timeEntries: result.rows });
  } catch {
    res.status(500).json({ success: false, error: "Failed to fetch time entries" });
  }
});

timeEntriesRouter.post("/time-entries", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id, client_id, service_id, start_time, end_time, duration_minutes, billable_minutes, total_amount, notes, pauses, travel_time_minutes, expenses } = req.body;
    if (!client_id || !start_time) {
      res.status(400).json({ success: false, error: "client_id and start_time are required" });
      return;
    }

    const userResult = await pool.query(
      "SELECT subscription_tier, subscription_end FROM users WHERE id = $1",
      [req.userId]
    );
    const userRow = userResult.rows[0];
    const now = new Date();
    const tier = userRow?.subscription_tier || "free";
    const isExpired = tier !== "free" && userRow?.subscription_end && new Date(userRow.subscription_end) < now;
    const effectiveTier = isExpired ? "free" : tier;

    if (effectiveTier === "free") {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const countResult = await pool.query(
        "SELECT COUNT(*)::int as count FROM time_entries WHERE user_id = $1 AND created_at >= $2",
        [req.userId, startOfMonth.toISOString()]
      );
      const entriesThisMonth = countResult.rows[0].count;
      if (entriesThisMonth >= 10) {
        res.status(403).json({
          success: false,
          error: "Free tier limit reached. You can create up to 10 time entries per month. Upgrade to continue.",
          code: "SUBSCRIPTION_LIMIT",
        });
        return;
      }
    }

    const clientCheck = await pool.query("SELECT id FROM clients WHERE id = $1 AND user_id = $2", [client_id, req.userId]);
    if (clientCheck.rows.length === 0) {
      res.status(400).json({ success: false, error: "Client not found" });
      return;
    }

    const insertId = id || undefined;
    const query = insertId
      ? `INSERT INTO time_entries (id, user_id, client_id, service_id, start_time, end_time, duration_minutes, billable_minutes, total_amount, notes, pauses, travel_time_minutes, expenses) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING *`
      : `INSERT INTO time_entries (user_id, client_id, service_id, start_time, end_time, duration_minutes, billable_minutes, total_amount, notes, pauses, travel_time_minutes, expenses) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *`;

    const params = insertId
      ? [insertId, req.userId, client_id, service_id || null, start_time, end_time || null, duration_minutes || 0, billable_minutes || 0, total_amount || 0, notes || null, JSON.stringify(pauses || []), travel_time_minutes || 0, expenses || 0]
      : [req.userId, client_id, service_id || null, start_time, end_time || null, duration_minutes || 0, billable_minutes || 0, total_amount || 0, notes || null, JSON.stringify(pauses || []), travel_time_minutes || 0, expenses || 0];

    const result = await pool.query(query, params);
    res.status(201).json({ success: true, timeEntry: result.rows[0] });
  } catch {
    res.status(500).json({ success: false, error: "Failed to create time entry" });
  }
});

timeEntriesRouter.put("/time-entries/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { client_id, service_id, start_time, end_time, duration_minutes, billable_minutes, total_amount, notes, pauses, travel_time_minutes, expenses } = req.body;
    const result = await pool.query(
      `UPDATE time_entries SET 
        client_id = COALESCE($1, client_id), service_id = $2, start_time = COALESCE($3, start_time),
        end_time = $4, duration_minutes = COALESCE($5, duration_minutes), billable_minutes = COALESCE($6, billable_minutes),
        total_amount = COALESCE($7, total_amount), notes = $8, pauses = COALESCE($9, pauses),
        travel_time_minutes = COALESCE($10, travel_time_minutes), expenses = COALESCE($11, expenses), updated_at = now()
       WHERE id = $12 AND user_id = $13 RETURNING *`,
      [client_id, service_id, start_time, end_time, duration_minutes, billable_minutes, total_amount, notes, pauses ? JSON.stringify(pauses) : null, travel_time_minutes, expenses, req.params.id, req.userId]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: "Time entry not found" });
      return;
    }
    res.json({ success: true, timeEntry: result.rows[0] });
  } catch {
    res.status(500).json({ success: false, error: "Failed to update time entry" });
  }
});

timeEntriesRouter.delete("/time-entries/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const result = await pool.query(
      "DELETE FROM time_entries WHERE id = $1 AND user_id = $2 RETURNING id",
      [req.params.id, req.userId]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: "Time entry not found" });
      return;
    }
    res.json({ success: true });
  } catch {
    res.status(500).json({ success: false, error: "Failed to delete time entry" });
  }
});

export default timeEntriesRouter;
