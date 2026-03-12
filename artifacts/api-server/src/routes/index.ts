import { Router, type IRouter } from "express";
import healthRouter from "./health";
import delaysRouter from "./delays";

const router: IRouter = Router();

router.use(healthRouter);
router.use(delaysRouter);

export default router;
