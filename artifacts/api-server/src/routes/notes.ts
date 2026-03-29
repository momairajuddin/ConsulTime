import { Router, type Response } from "express";
import { pool } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth";

const notesRouter = Router();

notesRouter.get("/predefined-notes", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const result = await pool.query(
      "SELECT * FROM predefined_notes WHERE user_id = $1 ORDER BY created_at ASC",
      [req.userId]
    );
    res.json({ success: true, notes: result.rows });
  } catch {
    res.status(500).json({ success: false, error: "Failed to fetch notes" });
  }
});

notesRouter.post("/predefined-notes", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { text } = req.body;
    if (!text) {
      res.status(400).json({ success: false, error: "Text is required" });
      return;
    }
    const result = await pool.query(
      "INSERT INTO predefined_notes (user_id, text) VALUES ($1, $2) RETURNING *",
      [req.userId, text]
    );
    res.status(201).json({ success: true, note: result.rows[0] });
  } catch {
    res.status(500).json({ success: false, error: "Failed to create note" });
  }
});

notesRouter.delete("/predefined-notes/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const result = await pool.query(
      "DELETE FROM predefined_notes WHERE id = $1 AND user_id = $2 RETURNING id",
      [req.params.id, req.userId]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: "Note not found" });
      return;
    }
    res.json({ success: true });
  } catch {
    res.status(500).json({ success: false, error: "Failed to delete note" });
  }
});

export default notesRouter;
