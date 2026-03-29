import { Router, type IRouter } from "express";
import healthRouter from "./health";
import emailRouter from "./email";
import authRouter from "./auth";
import clientsRouter from "./clients";
import servicesRouter from "./services";
import timeEntriesRouter from "./timeEntries";
import notesRouter from "./notes";
import invoicesRouter from "./invoices";
import subscriptionRouter from "./subscription";

const router: IRouter = Router();

router.use(healthRouter);
router.use(emailRouter);
router.use(authRouter);
router.use(clientsRouter);
router.use(servicesRouter);
router.use(timeEntriesRouter);
router.use(notesRouter);
router.use(invoicesRouter);
router.use(subscriptionRouter);

export default router;
