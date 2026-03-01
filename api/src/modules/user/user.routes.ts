import { Router } from "express";
import { UserController } from "./user.controller";
import {
	authenticateHeader,
	authorize,
} from "../../middlewares/auth.middleware";
const router = Router();
const controller = new UserController();
router.get(
	"/",
	authenticateHeader,
	authorize("read", "user"),
	controller.findAll
);

router.get(
	"/paged",
	authenticateHeader,
	authorize("read", "user"),

	controller.findAllPaginated
);
router.put(
	"/change-password",
	authenticateHeader,
	controller.changePassword
);
router.get(
	"/:id",
	authenticateHeader,
	authorize("read", "user"),
	controller.findById
);
router.post(
	"/",
	authenticateHeader,
	authorize("create", "user"),
	controller.create
);
router.put(
	"/:id",
	authenticateHeader,
	authorize("update", "user"),
	controller.update
);
router.delete(
	"/:id",
	authenticateHeader,
	authorize("delete", "user"),
	controller.delete
);
router.post(
	"/:id/reset-password",
	authenticateHeader,
	authorize("update", "user"),
	controller.resetPassword
);

export default router;
