import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import path from "path";
import { createProxyMiddleware } from "http-proxy-middleware";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors());
app.use(express.json({ limit: "25mb" }));
app.use(express.urlencoded({ extended: true, limit: "25mb" }));

app.use("/api", router);

const isProduction = process.env.NODE_ENV === "production";

if (isProduction) {
  const dashboardDist = path.resolve(process.cwd(), "artifacts/dashboard/dist/public");
  app.use("/dashboard", express.static(dashboardDist));
  app.get("/dashboard/*", (_req, res) => {
    res.sendFile(path.join(dashboardDist, "index.html"));
  });
} else {
  const DASHBOARD_PORT = process.env.DASHBOARD_PORT || "23183";
  app.use(
    "/dashboard",
    createProxyMiddleware({
      target: `http://localhost:${DASHBOARD_PORT}`,
      changeOrigin: true,
      ws: true,
      logger: logger as any,
    }),
  );
}

export default app;
