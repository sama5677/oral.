// dashboard.routes.js
import express from "express";
import multer from "multer";
import { authenticationMiddleware } from "../../Middleware/authentication.middleware.js";
import { patientOnlyMiddleware } from "../../Middleware/patient-only.middleware.js";
import { requireDb } from "../../Middleware/db.middleware.js";
import {
  createScanHandler,
  getScanHistoryHandler,
  getRecommendationsHandler,
  getActivityTimelineHandler,
  getDashboardOverviewHandler,
} from "./dashboard.controller.js";

const router = express.Router();

// -------------------- Multer Configuration --------------------
const storage = multer.memoryStorage(); // store files in memory
const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    // accept only image files
    if (file.mimetype.startsWith("image/")) cb(null, true);
    else cb(new Error("Only image files are allowed"), false);
  },
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max
  },
});

// -------------------- Apply Middlewares --------------------
router.use(requireDb);
router.use(authenticationMiddleware());

// -------------------- Dashboard Routes --------------------

// GET /api/v1/patient/dashboard
router.get(
  "/patient/dashboard",
  patientOnlyMiddleware(),
  getDashboardOverviewHandler
);

// -------------------- Scan Routes --------------------

// POST /api/v1/patient/scans
// Only accept image in `image` field (multipart/form-data) or imageUrl
router.post(
  "/scans",
  patientOnlyMiddleware(),
  upload.fields([{ name: "image", maxCount: 1 }]), // <-- only 'image'
  createScanHandler
);

// GET /api/v1/patient/scans/history
router.get(
  "/scans/history",
  patientOnlyMiddleware(),
  getScanHistoryHandler
);

// -------------------- Recommendation Routes --------------------

// GET /api/v1/patient/recommendations
router.get(
  "/recommendations",
  patientOnlyMiddleware(),
  getRecommendationsHandler
);

// -------------------- Activity Timeline Routes --------------------

// GET /api/v1/patient/activity
router.get(
  "/patient/activity",
  patientOnlyMiddleware(),
  getActivityTimelineHandler
);

export default router;
