import express from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import authRoutes from "./routes/auth.js";
import userRoutes from "./routes/users.js";
import categoriesRoutes from "./routes/categories.js";
import notesRoutes from "./routes/notes.js";
import diaryRoutes from "./routes/diary.js";
import plannerRoutes from "./routes/planner.js";
import dashboardRoutes from "./routes/dashboard.js";
import { protectOrigin } from "./middleware/origin.js";
import { errorHandler } from "./lib/http.js";
const app = express();
app.disable("x-powered-by");
app.use(helmet());
app.use(express.json({ limit: "200kb" }));
app.use(cookieParser());
app.use("/api", protectOrigin);
app.get("/api/health", (req, res) => res.json({ data: { status: "ok" } }));
// Rate limit in-memory is adequate for local dev, not distributed serverless deployment.
const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    error: {
      code: "RATE_LIMIT",
      message: "Muitas tentativas. Tente novamente mais tarde.",
    },
  },
});
app.use("/api/auth", authLimit, authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/categories", categoriesRoutes);
app.use("/api/notes", notesRoutes);
app.use("/api/diary", diaryRoutes);
app.use("/api/planner", plannerRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use((req, res) =>
  res
    .status(404)
    .json({ error: { code: "NOT_FOUND", message: "Rota não encontrada." } }),
);
app.use(errorHandler);
export default app;
