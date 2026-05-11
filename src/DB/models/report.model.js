import mongoose from "mongoose";

const reportSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    scanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Scan",
      required: true,
      index: true,
    },
    consultationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Consultation",
      default: null,
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reportType: {
      type: String,
      enum: ["scan", "consultation", "comprehensive"],
      default: "scan",
    },
    status: {
      type: String,
      enum: ["generated", "downloaded"],
      default: "generated",
    },
    metadata: {
      generatedAt: {
        type: Date,
        default: Date.now,
      },
      generatedBy: {
        type: String,
        enum: ["system", "doctor", "patient"],
        default: "system",
      },
      downloadCount: {
        type: Number,
        default: 0,
      },
      lastDownloadedAt: {
        type: Date,
        default: null,
      },
    },
    // Store compiled report data for faster regeneration
    compiledData: {
      patientInfo: {
        fullName: String,
        email: String,
        phone: String,
        patientId: String,
      },
      scanInfo: {
        imageUrl: String,
        uploadDate: Date,
        scanType: String,
        aiResult: mongoose.Schema.Types.Mixed,
        userAnswers: mongoose.Schema.Types.Mixed,
      },
      doctorRecommendations: [{
        message: String,
        recommendationType: String,
        priority: String,
        createdAt: Date,
      }],
      consultationNotes: {
        doctorComments: String,
        prescriptions: String,
        followUpNotes: String,
      },
    },
  },
  {
    timestamps: true,
  }
);

// Index for efficient queries
reportSchema.index({ patientId: 1, createdAt: -1 });
reportSchema.index({ scanId: 1 });
reportSchema.index({ consultationId: 1 });

const Report =
  mongoose.models.Report || mongoose.model("Report", reportSchema);

export default Report;