import { Router } from "express";
import appAuthRouter from "./auth";
import appShopsRouter from "./shops";
import appExpertsRouter from "./experts";
import appServicesRouter from "./services";
import appReservationsRouter from "./reservations";
import appFavoritesRouter from "./favorites";
import appReviewsRouter from "./reviews";
import appMyRouter from "./my";
import appExpertRouter from "./expert";
import appChatRouter from "./chat";
import appNoticesRouter from "./notices";
import appNotificationsRouter from "./notifications";
import storageRouter from "../storage";

const router = Router();

router.use("/auth", appAuthRouter);
router.use("/shops", appShopsRouter);
router.use("/experts", appExpertsRouter);
router.use("/services", appServicesRouter);
router.use("/reservations", appReservationsRouter);
router.use("/favorites", appFavoritesRouter);
router.use("/reviews", appReviewsRouter);
router.use("/my", appMyRouter);
router.use("/expert", appExpertRouter);
router.use("/chat", appChatRouter);
router.use("/notices", appNoticesRouter);
router.use("/notifications", appNotificationsRouter);
router.use(storageRouter);

export default router;
