import express from "express";
import { authenticationMiddleware } from "../../Middleware/authentication.middleware.js";
import { allowRoles } from "../../Middleware/authorization.middleware.js";
import { validationMiddleware } from "../../Middleware/validation.middleware.js";
import { reportIdSchema } from "../../Validators/report.schema.js";
import {
  downloadReport,
  getReportMetadata,
} from "./report.controller.js";

const router = express.Router();

/**
 * Report Routes
 * Base path: /api/v1/reports
 */

// Download medical report PDF
// Accessible by authenticated patients (their own reports) and doctors (their patients' reports)
router.get(
  "/:reportId/download",
  authenticationMiddleware(),
  allowRoles(["patient", "doctor"]),
  validationMiddleware(reportIdSchema),
  downloadReport
);

// Get report metadata
// Accessible by authenticated patients (their own reports) and doctors (their patients' reports)
router.get(
  "/:reportId/metadata",
  authenticationMiddleware(),
  allowRoles(["patient", "doctor"]),
  validationMiddleware(reportIdSchema),
  getReportMetadata
);

export default router;