import {
  generateAndDownloadReportService,
  getReportMetadataService,
} from "./services/report.service.js";

/**
 * Download medical report PDF
 * GET /api/v1/reports/:reportId/download
 */
export const downloadReport = async (req, res) => {
  try {
    await generateAndDownloadReportService(req, res);
  } catch (error) {
    console.error('Download report controller error:', error);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        message: "Error downloading report",
        error: error.message,
      });
    }
  }
};

/**
 * Get report metadata
 * GET /api/v1/reports/:reportId/metadata
 */
export const getReportMetadata = async (req, res) => {
  try {
    await getReportMetadataService(req, res);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error retrieving report metadata",
      error: error.message,
    });
  }
};