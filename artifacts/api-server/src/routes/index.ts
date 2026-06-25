import { Router, type IRouter } from "express";
import healthRouter from "./health";
import projectsRouter from "./projects";
import assetsRouter from "./assets";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(projectsRouter);
router.use(assetsRouter);
router.use(dashboardRouter);

export default router;
