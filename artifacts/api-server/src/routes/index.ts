import { Router, type IRouter } from "express";
import healthRouter from "./health";
import stationsRouter from "./stations";
import railRoutesRouter from "./rail-routes";
import journeysRouter from "./journeys";

const router: IRouter = Router();

router.use(healthRouter);
router.use(stationsRouter);
router.use(railRoutesRouter);
router.use(journeysRouter);

export default router;
