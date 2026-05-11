import PDFDocument from "pdfkit";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import User from "../../../DB/models/users.model.js";
import Scan from "../../../DB/models/scan.model.js";
import Consultation from "../../../DB/models/consultation.model.js";
import Recommendation from "../../../DB/models/recommendation.model.js";
import Report from "../../../DB/models/report.model.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Generate medical report PDF
 */
export const generateMedicalReportPDF = async (reportData) => {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 50,
        bufferPages: true,
      });

      const buffers = [];

      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => {
        const pdfBuffer = Buffer.concat(buffers);
        resolve(pdfBuffer);
      });

      doc.on('error', reject);

      // Add header
      doc.fontSize(24).font('Helvetica-Bold').text('Medical Report', {
        align: 'center',
        underline: true,
      });

      doc.moveDown(2);

      // Report metadata
      doc.fontSize(10).font('Helvetica').text(`Report ID: ${reportData.reportId}`, { align: 'right' });
      doc.text(`Generated: ${new Date().toLocaleString()}`, { align: 'right' });
      doc.moveDown();

      // 1. Patient Information Section
      doc.fontSize(16).font('Helvetica-Bold').text('1. Patient Information');
      doc.moveDown(0.5);

      doc.fontSize(12).font('Helvetica');
      doc.text(`Full Name: ${reportData.patientInfo.fullName || 'N/A'}`);
      doc.text(`Email: ${reportData.patientInfo.email || 'N/A'}`);
      doc.text(`Phone: ${reportData.patientInfo.phone || 'N/A'}`);
      doc.text(`Patient ID: ${reportData.patientInfo.patientId || 'N/A'}`);
      doc.moveDown();

      // 2. Scan Information Section
      doc.fontSize(16).font('Helvetica-Bold').text('2. Scan Information');
      doc.moveDown(0.5);

      doc.fontSize(12).font('Helvetica');
      doc.text(`Scan Type: ${reportData.scanInfo.scanType || 'N/A'}`);
      doc.text(`Upload Date: ${reportData.scanInfo.uploadDate ? new Date(reportData.scanInfo.uploadDate).toLocaleString() : 'N/A'}`);
      doc.text(`Risk Level: ${reportData.scanInfo.riskLevel || 'N/A'}`);
      doc.moveDown();

      // AI Analysis Results
      doc.fontSize(14).font('Helvetica-Bold').text('AI Analysis Results:');
      doc.moveDown(0.5);

      if (reportData.scanInfo.aiResult) {
        const ai = reportData.scanInfo.aiResult;
        doc.fontSize(12).font('Helvetica');
        doc.text(`Diagnosis: ${ai.diagnosis || 'N/A'}`);
        doc.text(`Confidence Score: ${ai.confidence ? (ai.confidence * 100).toFixed(2) + '%' : 'N/A'}`);
        doc.text(`Cancer Probability: ${ai.cancerProbability ? (ai.cancerProbability * 100).toFixed(2) + '%' : 'N/A'}`);
        doc.text(`Non-Cancer Probability: ${ai.nonCancerProbability ? (ai.nonCancerProbability * 100).toFixed(2) + '%' : 'N/A'}`);
        if (ai.riskScore) {
          doc.text(`Risk Score: ${ai.riskScore}/100`);
        }
      } else {
        doc.text('No AI analysis data available');
      }
      doc.moveDown();

      // Patient Questionnaire Answers
      if (reportData.scanInfo.userAnswers && Object.keys(reportData.scanInfo.userAnswers).length > 0) {
        doc.fontSize(14).font('Helvetica-Bold').text('Patient Questionnaire Answers:');
        doc.moveDown(0.5);

        doc.fontSize(12).font('Helvetica');
        Object.entries(reportData.scanInfo.userAnswers).forEach(([question, answer]) => {
          doc.text(`${question}: ${answer}`);
        });
        doc.moveDown();
      }

      // 3. Doctor Recommendations Section
      if (reportData.doctorRecommendations && reportData.doctorRecommendations.length > 0) {
        doc.fontSize(16).font('Helvetica-Bold').text('3. Doctor Recommendations');
        doc.moveDown(0.5);

        doc.fontSize(12).font('Helvetica');
        reportData.doctorRecommendations.forEach((rec, index) => {
          doc.text(`${index + 1}. ${rec.message}`);
          doc.text(`   Type: ${rec.recommendationType} | Priority: ${rec.priority}`);
          doc.text(`   Date: ${new Date(rec.createdAt).toLocaleString()}`);
          doc.moveDown(0.5);
        });
      }

      // 4. Consultation Notes Section
      if (reportData.consultationNotes) {
        doc.fontSize(16).font('Helvetica-Bold').text('4. Consultation Notes');
        doc.moveDown(0.5);

        doc.fontSize(12).font('Helvetica');
        if (reportData.consultationNotes.doctorComments) {
          doc.text(`Doctor Comments: ${reportData.consultationNotes.doctorComments}`);
          doc.moveDown();
        }
        if (reportData.consultationNotes.prescriptions) {
          doc.text(`Prescriptions: ${reportData.consultationNotes.prescriptions}`);
          doc.moveDown();
        }
        if (reportData.consultationNotes.followUpNotes) {
          doc.text(`Follow-up Notes: ${reportData.consultationNotes.followUpNotes}`);
          doc.moveDown();
        }
      }

      // 5. Report Metadata
      doc.fontSize(16).font('Helvetica-Bold').text('5. Report Metadata');
      doc.moveDown(0.5);

      doc.fontSize(12).font('Helvetica');
      doc.text(`Doctor Name: ${reportData.doctorName || 'N/A'}`);
      doc.text(`Report Generated: ${new Date().toLocaleString()}`);
      doc.moveDown(2);

      // Footer
      doc.fontSize(10).font('Helvetica-Oblique').text(
        'This report is generated electronically and contains confidential medical information. ' +
        'Please consult with your healthcare provider for any medical decisions.',
        { align: 'center' }
      );

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
};

/**
 * Compile report data from database
 */
export const compileReportData = async (scanId, patientId) => {
  try {
    // Fetch patient info
    const patient = await User.findById(patientId).select('fullName email phone');
    if (!patient) {
      throw new Error('Patient not found');
    }

    // Fetch scan info
    const scan = await Scan.findById(scanId).populate('patientId', 'fullName email phone');
    if (!scan) {
      throw new Error('Scan not found');
    }

    // Verify patient owns the scan
    if (scan.patientId._id.toString() !== patientId.toString()) {
      throw new Error('Unauthorized access to scan');
    }

    // Fetch recommendations
    const recommendations = await Recommendation.find({ scanId })
      .sort({ createdAt: -1 })
      .select('message recommendationType priority createdAt');

    // Fetch consultation if exists
    const consultation = await Consultation.findOne({
      patientId,
      isActive: true
    }).populate('doctorId', 'fullName specialization');

    // Compile data
    const reportData = {
      reportId: `RPT-${Date.now()}-${scanId.slice(-6)}`,
      patientInfo: {
        fullName: patient.fullName,
        email: patient.email,
        phone: patient.phone,
        patientId: patient._id.toString(),
      },
      scanInfo: {
        imageUrl: scan.imageUrl,
        uploadDate: scan.createdAt,
        scanType: scan.scanType,
        riskLevel: scan.riskLevel,
        aiResult: scan.aiResult,
        userAnswers: scan.userAnswers,
      },
      doctorRecommendations: recommendations.map(rec => ({
        message: rec.message,
        recommendationType: rec.recommendationType,
        priority: rec.priority,
        createdAt: rec.createdAt,
      })),
      consultationNotes: consultation ? {
        doctorComments: 'Consultation completed',
        prescriptions: 'Please consult doctor for prescriptions',
        followUpNotes: 'Follow doctor recommendations',
      } : null,
      doctorName: consultation?.doctorId?.fullName || 'System Generated',
    };

    return reportData;
  } catch (error) {
    throw new Error(`Failed to compile report data: ${error.message}`);
  }
};

/**
 * Generate and download medical report
 */
export const generateAndDownloadReportService = async (req, res) => {
  try {
    const { reportId } = req.params;
    const userId = req.authUser._id;
    const userRole = req.authUser.role;

    // For now, we'll use scanId as reportId (can be enhanced later)
    const scanId = reportId;

    // Fetch scan to verify ownership
    const scan = await Scan.findById(scanId);
    if (!scan) {
      return res.status(404).json({
        success: false,
        message: "Scan not found",
      });
    }

    // Check authorization: patient can only access their own scans, doctors can access their patients' scans
    let authorized = false;
    if (userRole === 'patient') {
      authorized = scan.patientId.toString() === userId.toString();
    } else if (userRole === 'doctor') {
      // Check if doctor has an active consultation with this patient
      const consultation = await Consultation.findOne({
        patientId: scan.patientId,
        doctorId: userId,
        isActive: true,
      });
      authorized = !!consultation;
    }

    if (!authorized) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized to access this report",
      });
    }

    // Compile report data
    const reportData = await compileReportData(scanId, scan.patientId);

    // Generate PDF
    const pdfBuffer = await generateMedicalReportPDF(reportData);

    // Create or update report record
    const report = await Report.findOneAndUpdate(
      { scanId, patientId: scan.patientId },
      {
        $set: {
          patientId: scan.patientId,
          scanId,
          reportType: 'scan',
          status: 'downloaded',
          'metadata.generatedAt': new Date(),
          'metadata.generatedBy': userRole,
          'metadata.lastDownloadedAt': new Date(),
          compiledData: reportData,
        },
        $inc: {
          'metadata.downloadCount': 1,
        },
      },
      { upsert: true, new: true }
    );

    // Set response headers
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=medical-report-${reportData.patientInfo.patientId}-${Date.now()}.pdf`);
    res.setHeader('Content-Length', pdfBuffer.length);

    // Send PDF buffer
    res.send(pdfBuffer);

  } catch (error) {
    console.error('Report generation error:', error);
    return res.status(500).json({
      success: false,
      message: "Error generating report",
      error: error.message,
    });
  }
};

/**
 * Get report metadata (without downloading)
 */
export const getReportMetadataService = async (req, res) => {
  try {
    const { reportId } = req.params;
    const userId = req.authUser._id;
    const userRole = req.authUser.role;

    const scanId = reportId;

    const scan = await Scan.findById(scanId);
    if (!scan) {
      return res.status(404).json({
        success: false,
        message: "Report not found",
      });
    }

    // Check authorization
    let authorized = false;
    if (userRole === 'patient') {
      authorized = scan.patientId.toString() === userId.toString();
    } else if (userRole === 'doctor') {
      const consultation = await Consultation.findOne({
        patientId: scan.patientId,
        doctorId: userId,
        isActive: true,
      });
      authorized = !!consultation;
    }

    if (!authorized) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized to access this report",
      });
    }

    const report = await Report.findOne({ scanId }).select('metadata compiledData.reportId');

    return res.status(200).json({
      success: true,
      message: "Report metadata retrieved successfully",
      data: {
        reportId: report?.compiledData?.reportId || `RPT-${Date.now()}-${scanId.slice(-6)}`,
        scanId,
        generatedAt: report?.metadata?.generatedAt || null,
        downloadCount: report?.metadata?.downloadCount || 0,
        lastDownloadedAt: report?.metadata?.lastDownloadedAt || null,
      },
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Error retrieving report metadata",
      error: error.message,
    });
  }
};