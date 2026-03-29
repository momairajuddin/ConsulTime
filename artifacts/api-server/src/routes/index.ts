import { Router, type IRouter } from "express";
import healthRouter from "./health";
import emailRouter from "./email";
import authRouter from "./auth";

const router: IRouter = Router();

router.use(healthRouter);
router.use(emailRouter);
router.use(authRouter);

export default router;
