import { Router, type IRouter } from "express";
import healthRouter from "./health";
import contactsRouter from "./contacts";
import remindersRouter from "./reminders";
import callsRouter from "./calls";

const router: IRouter = Router();

router.use(healthRouter);
router.use(contactsRouter);
router.use(remindersRouter);
router.use(callsRouter);

export default router;
