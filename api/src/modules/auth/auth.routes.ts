import { Router } from "express";
import { AuthController } from "./auth.controller";
import { authenticateHeader } from "../../middlewares/auth.middleware";

const router = Router();
const authController = new AuthController();

router.post("/refresh-token", authController.refresh);

router.post("/logout", authController.logout);

router.post("/login", authController.login);

router.post("/sign-up", authController.signUp);

router.get("/identification", authenticateHeader, authController.identify);

router.get("/profile", authenticateHeader, authController.getProfile);

export default router;
