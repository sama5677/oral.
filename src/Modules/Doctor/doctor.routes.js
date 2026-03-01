import express from "express";
import { authenticationMiddleware } from "../../Middleware/authentication.middleware.js";
import { requireDb } from "../../Middleware/db.middleware.js";
import {
  getDashboardHandler,
  getActivityFeedHandler,
  getPatientDirectoryHandler,
  getScanDetailsHandler,
  submitScanReviewHandler,
} from "./doctor.controller.js";

const router = express.Router();

// Doctor-only middleware
const doctorOnlyMiddleware = (req, res, next) => {
  if (req.authUser?.role !== "doctor") {
    return res.status(403).json({
      success: false,
      message: "Only doctors can access this resource",
    });
  }
  next();
};

// Apply authentication and database middleware to all routes
router.use(requireDb);
router.use(authenticationMiddleware());
router.use(doctorOnlyMiddleware);

/**
 * Dashboard Overview
 */
// GET /api/v1/doctor/dashboard
router.get("/dashboard", getDashboardHandler);

/**
 * Activity Feed
 */
// GET /api/v1/doctor/activity
router.get("/activity", getActivityFeedHandler);

/**
 * Patient Directory
 */
// GET /api/v1/doctor/patients
router.get("/patients", getPatientDirectoryHandler);

/**
 * Scan Review
 */
// GET /api/v1/doctor/scans/:scanId
router.get("/scans/:scanId", getScanDetailsHandler);

// POST /api/v1/doctor/scans/:scanId/review
router.post("/scans/:scanId/review", submitScanReviewHandler);

export default router;
