import { Router } from "express";
import { clearAuthCookie, requireAuth, setAuthCookie } from "../middleware/auth.js";
import { loginSchema, registerSchema } from "../schemas/auth.js";
import { getCurrentUser, loginUser, registerUser } from "../services/auth.js";

export const authRouter = Router();

authRouter.post("/register", async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const { user, token } = await registerUser(data);
    setAuthCookie(res, token);
    res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/login", async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const { user, token } = await loginUser(data);
    setAuthCookie(res, token);
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/logout", (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

authRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const user = await getCurrentUser(req.user!.userId);
    res.json({ user });
  } catch (err) {
    next(err);
  }
});
