import { Router, Request, Response, NextFunction } from "express";
import healthRouter from "./health";
import shopsRouter from "./shops";
import expertsRouter from "./experts";
import membershipsRouter from "./memberships";
import reservationsRouter from "./reservations";
import inquiriesRouter from "./inquiries";
import dashboardRouter from "./dashboard";
import usersRouter from "./users";
import reviewDisputesRouter from "./review-disputes";
import noticesRouter from "./notices";
import settlementsRouter from "./settlements";
import shopApplicationsRouter from "./shop-applications";
import notifySignupsRouter from "./notify-signups";
import careerVerificationsRouter from "./career-verifications";
import { requireAuth } from "../middleware/auth";

const router = Router();

router.use(requireAuth);

router.use(healthRouter);
router.use("/shops", shopsRouter);
router.use("/experts", expertsRouter);
router.use("/memberships", membershipsRouter);
router.use("/reservations", reservationsRouter);
router.use("/inquiries", inquiriesRouter);
router.use("/dashboard", dashboardRouter);
router.use("/users", usersRouter);
router.use("/review-disputes", reviewDisputesRouter);
router.use("/notices", noticesRouter);
router.use("/settlements", settlementsRouter);
router.use("/shop-applications", shopApplicationsRouter);
router.use("/notify-signups", notifySignupsRouter);
router.use("/career-verifications", careerVerificationsRouter);

export default router;
