import { Router, type Response } from "express";
import { pool } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth";

const subscriptionRouter = Router();

const TIERS = {
  free: { name: "Free", price: 0, entriesPerMonth: 10 },
  monthly: { name: "Monthly", price: 19.99, entriesPerMonth: Infinity },
  yearly: { name: "Yearly", price: 199.0, entriesPerMonth: Infinity },
} as const;

subscriptionRouter.get("/subscription", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const result = await pool.query(
      "SELECT subscription_tier, subscription_start, subscription_end FROM users WHERE id = $1",
      [req.userId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: "User not found" });
      return;
    }

    const user = result.rows[0];
    const tier = user.subscription_tier || "free";
    const tierInfo = TIERS[tier as keyof typeof TIERS] || TIERS.free;

    const now = new Date();
    const isExpired = tier !== "free" && user.subscription_end && new Date(user.subscription_end) < now;

    const effectiveTier = isExpired ? "free" : tier;
    const effectiveTierInfo = TIERS[effectiveTier as keyof typeof TIERS] || TIERS.free;

    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const countResult = await pool.query(
      "SELECT COUNT(*)::int as count FROM time_entries WHERE user_id = $1 AND created_at >= $2",
      [req.userId, startOfMonth.toISOString()]
    );
    const entriesThisMonth = countResult.rows[0].count;

    res.json({
      success: true,
      subscription: {
        tier: effectiveTier,
        name: effectiveTierInfo.name,
        price: effectiveTierInfo.price,
        entriesPerMonth: effectiveTierInfo.entriesPerMonth === Infinity ? -1 : effectiveTierInfo.entriesPerMonth,
        entriesThisMonth,
        canCreateEntry: effectiveTierInfo.entriesPerMonth === Infinity || entriesThisMonth < effectiveTierInfo.entriesPerMonth,
        remainingEntries: effectiveTierInfo.entriesPerMonth === Infinity ? -1 : Math.max(0, effectiveTierInfo.entriesPerMonth - entriesThisMonth),
        subscriptionStart: user.subscription_start,
        subscriptionEnd: user.subscription_end,
        isExpired: !!isExpired,
      },
      tiers: Object.entries(TIERS).map(([key, val]) => ({
        id: key,
        name: val.name,
        price: val.price,
        entriesPerMonth: val.entriesPerMonth === Infinity ? -1 : val.entriesPerMonth,
      })),
    });
  } catch (err) {
    console.error("[SUBSCRIPTION] Error:", err);
    res.status(500).json({ success: false, error: "Failed to fetch subscription" });
  }
});

subscriptionRouter.post("/subscription/upgrade", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { tier } = req.body;

    if (!tier || !["monthly", "yearly"].includes(tier)) {
      res.status(400).json({ success: false, error: "Invalid tier. Must be 'monthly' or 'yearly'" });
      return;
    }

    const now = new Date();
    let endDate: Date;

    if (tier === "monthly") {
      endDate = new Date(now);
      endDate.setMonth(endDate.getMonth() + 1);
    } else {
      endDate = new Date(now);
      endDate.setFullYear(endDate.getFullYear() + 1);
    }

    await pool.query(
      "UPDATE users SET subscription_tier = $1, subscription_start = $2, subscription_end = $3 WHERE id = $4",
      [tier, now.toISOString(), endDate.toISOString(), req.userId]
    );

    const tierInfo = TIERS[tier as keyof typeof TIERS];
    console.log(`[SUBSCRIPTION] User ${req.userId} upgraded to ${tier}`);

    res.json({
      success: true,
      subscription: {
        tier,
        name: tierInfo.name,
        price: tierInfo.price,
        subscriptionStart: now.toISOString(),
        subscriptionEnd: endDate.toISOString(),
      },
    });
  } catch (err) {
    console.error("[SUBSCRIPTION] Upgrade error:", err);
    res.status(500).json({ success: false, error: "Failed to upgrade subscription" });
  }
});

subscriptionRouter.post("/subscription/cancel", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await pool.query(
      "UPDATE users SET subscription_tier = 'free', subscription_start = NULL, subscription_end = NULL WHERE id = $1",
      [req.userId]
    );

    console.log(`[SUBSCRIPTION] User ${req.userId} cancelled subscription`);

    res.json({ success: true, message: "Subscription cancelled. You are now on the Free tier." });
  } catch (err) {
    console.error("[SUBSCRIPTION] Cancel error:", err);
    res.status(500).json({ success: false, error: "Failed to cancel subscription" });
  }
});

export default subscriptionRouter;
export { TIERS };
