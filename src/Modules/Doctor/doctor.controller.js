import {
  getDashboardOverviewService,
  getActivityFeedService,
  getPatientDirectoryService,
  getScanDetailsService,
  submitScanReviewService,
} from "./services/doctor.service.js";

/**
 * GET /api/v1/doctor/dashboard
 * Get dashboard overview with stats and charts
 */
export const getDashboardHandler = async (req, res, next) => {
  try {
    const doctorId = req.authUser._id;
    const dashboard = await getDashboardOverviewService(doctorId);
    return res.status(200).json({
      success: true,
      message: "Dashboard overview retrieved successfully",
      data: dashboard,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/doctor/activity
 * Get recent activity feed
 */
export const getActivityFeedHandler = async (req, res, next) => {
  try {
    const { limit = 20 } = req.query;
    const activities = await getActivityFeedService(parseInt(limit));
    return res.status(200).json({
      success: true,
      message: "Activity feed retrieved successfully",
      data: { activities, count: activities.length },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/doctor/patients
 * Get patient directory with search and filter
 */
export const getPatientDirectoryHandler = async (req, res, next) => {
  try {
    const { filter = "all", search = "", page = 1, limit = 10 } = req.query;
    const result = await getPatientDirectoryService(
      filter,
      search,
      parseInt(page),
      parseInt(limit)
    );
    return res.status(200).json({
      success: true,
      message: "Patient directory retrieved successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/doctor/scans/:scanId
 * Get scan details for review
 */
export const getScanDetailsHandler = async (req, res, next) => {
  try {
    const { scanId } = req.params;
    const scanDetails = await getScanDetailsService(scanId);
    return res.status(200).json({
      success: true,
      message: "Scan details retrieved successfully",
      data: scanDetails,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/doctor/scans/:scanId/review
 * Submit doctor review for a scan
 */
export const submitScanReviewHandler = async (req, res, next) => {
  try {
    const doctorId = req.authUser._id;
    const { scanId } = req.params;
    const { clinicalNotes, decision, messageToPatient } = req.body;

    // Validate decision
    if (!["follow-up", "biopsy", "specialist"].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: "Invalid decision. Must be 'follow-up', 'biopsy', or 'specialist'.",
      });
    }

    const result = await submitScanReviewService(scanId, doctorId, {
      clinicalNotes,
      decision,
      messageToPatient,
    });

    return res.status(200).json({
      success: true,
      message: "Scan review submitted successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
