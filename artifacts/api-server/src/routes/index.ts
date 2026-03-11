import { Router } from "express";
import healthRouter from "./health";
import shopsRouter from "./shops";
import expertsRouter from "./experts";
import membershipsRouter from "./memberships";
import serviceTemplatesRouter from "./serviceTemplates";
import reservationsRouter from "./reservations";
import inquiriesRouter from "./inquiries";
import dashboardRouter from "./dashboard";

const router = Router();

router.use(healthRouter);
router.use("/shops", shopsRouter);
router.use("/experts", expertsRouter);
router.use("/memberships", membershipsRouter);
router.use("/service-templates", serviceTemplatesRouter);
router.use("/reservations", reservationsRouter);
router.use("/inquiries", inquiriesRouter);
router.use("/dashboard", dashboardRouter);

export default router;
