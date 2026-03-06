import { Router, Response, Request } from "express";

const router = Router();

router.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", message: "abuqelemsis" });
});

export default router;
