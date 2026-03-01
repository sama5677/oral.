import Scan from "../../../DB/models/scan.model.js";
import User from "../../../DB/models/users.model.js";
import Recommendation from "../../../DB/models/recommendation.model.js";

/**
 * Get dashboard overview stats for doctor
 * - totalPatients (assigned)
 * - newScansToday
 * - highRiskCases
 * - upcomingAppointmentsCount
 * - verificationStatus
 * - weeklyScans (bar chart)
 */
export const getDashboardOverviewService = async (doctorId) => {
  try {
    // Get doctor info for verification status
    const doctor = await User.findById(doctorId).select("status");
    if (!doctor) throw new Error("Doctor not found");

    // Get all scans (doctor can review any patient's scans, not just assigned)
    const totalScans = await Scan.countDocuments();
    
    // New scans today
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);
    
    const newScansToday = await Scan.countDocuments({
      createdAt: { $gte: startOfDay, $lte: endOfDay },
    });

    // High risk cases
    const highRiskCases = await Scan.countDocuments({ riskLevel: "high" });

    // Total unique patients
    const uniquePatients = await Scan.distinct("patientId");
    const totalPatients = uniquePatients.length;

    // Upcoming appointments count (approximation: pending recommendations)
    const upcomingAppointments = await Recommendation.countDocuments({
      status: "pending",
    });

    // Weekly scan volume (last 7 days)
    const weeklyScans = await getWeeklyScanVolumeService();

    // Risk distribution (for donut chart)
    const riskDistribution = await getRiskDistributionService();

    // Patient growth (last 6 months)
    const patientGrowth = await getPatientGrowthService();

    return {
      stats: {
        totalPatients,
        newScansToday,
        highRiskCases,
        upcomingAppointmentsCount: upcomingAppointments,
        verificationStatus: doctor.status, // pending, approved, rejected
      },
      charts: {
        weeklyScans,
        riskDistribution,
        patientGrowth,
      },
    };
  } catch (error) {
    throw error;
  }
};

/**
 * Get weekly scan volume (last 7 days, grouped by day of week)
 */
export const getWeeklyScanVolumeService = async () => {
  try {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const scans = await Scan.find({
      createdAt: { $gte: sevenDaysAgo },
    }).lean();

    // Group by day of week
    const daysOfWeek = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const weekData = daysOfWeek.map((day) => ({
      day,
      scans: 0,
    }));

    scans.forEach((scan) => {
      const dayOfWeek = new Date(scan.createdAt).getDay();
      weekData[dayOfWeek].scans += 1;
    });

    return weekData;
  } catch (error) {
    throw error;
  }
};

/**
 * Get risk distribution (percentages)
 */
export const getRiskDistributionService = async () => {
  try {
    const totalScans = await Scan.countDocuments();
    if (totalScans === 0) {
      return { low: 0, medium: 0, high: 0 };
    }

    const distribution = await Scan.aggregate([
      {
        $group: {
          _id: "$riskLevel",
          count: { $sum: 1 },
        },
      },
    ]);

    const result = { low: 0, medium: 0, high: 0 };
    distribution.forEach((item) => {
      if (item._id && result.hasOwnProperty(item._id)) {
        result[item._id] = Math.round((item.count / totalScans) * 100);
      }
    });

    return result;
  } catch (error) {
    throw error;
  }
};

/**
 * Get patient growth (cumulative count over last 6 months)
 */
export const getPatientGrowthService = async () => {
  try {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const patients = await User.find({
      role: "patient",
      createdAt: { $gte: sixMonthsAgo },
    })
      .select("createdAt")
      .lean();

    // Group by month
    const monthData = {};
    const months = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];

    // Initialize last 6 months
    for (let i = 5; i >= 0; i--) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const key = `${months[date.getMonth()]}`;
      monthData[key] = 0;
    }

    // Count patients by month
    patients.forEach((patient) => {
      const month = new Date(patient.createdAt);
      const key = months[month.getMonth()];
      monthData[key] += 1;
    });

    // Convert to cumulative
    const result = [];
    let cumulative = 0;
    Object.keys(monthData).forEach((month) => {
      cumulative += monthData[month];
      result.push({ month, patients: cumulative });
    });

    return result;
  } catch (error) {
    throw error;
  }
};

/**
 * Get recent activity feed for doctor
 * Combines: scans, reviews, alerts
 */
export const getActivityFeedService = async (limit = 20) => {
  try {
    const activities = [];

    // Get recent scans
    const recentScans = await Scan.find()
      .populate("patientId", "fullName")
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    recentScans.forEach((scan) => {
      activities.push({
        id: `scan_${scan._id}`,
        type: "scan",
        message: `New scan submitted - Risk Level: ${scan.riskLevel.toUpperCase()}`,
        patientName: scan.patientId?.fullName || "Unknown Patient",
        createdAt: scan.createdAt,
        metadata: { scanId: scan._id, riskLevel: scan.riskLevel },
      });
    });

    // Get high-risk alerts (scans with high risk from last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const highRiskScans = await Scan.find({
      riskLevel: "high",
      createdAt: { $gte: sevenDaysAgo },
    })
      .populate("patientId", "fullName")
      .sort({ createdAt: -1 })
      .lean();

    highRiskScans.forEach((scan) => {
      activities.push({
        id: `alert_${scan._id}`,
        type: "alert",
        message: `HIGH RISK CASE - ${scan.aiResult?.diagnosis || "Uncertain"}`,
        patientName: scan.patientId?.fullName || "Unknown Patient",
        createdAt: scan.createdAt,
        metadata: { scanId: scan._id, riskLevel: "high" },
      });
    });

    // Sort by newest first and limit
    activities.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return activities.slice(0, limit);
  } catch (error) {
    throw error;
  }
};

/**
 * Get patient directory with search and filter
 */
export const getPatientDirectoryService = async (
  filterType = "all",
  searchQuery = "",
  page = 1,
  limit = 10
) => {
  try {
    const skip = (page - 1) * limit;

    // Build query
    const query = { role: "patient" };

    if (searchQuery) {
      query.$or = [
        { fullName: { $regex: searchQuery, $options: "i" } },
        { email: { $regex: searchQuery, $options: "i" } },
      ];
    }

    // Get patients
    const patients = await User.find(query)
      .select("fullName age email phone")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    // Enrich with last scan and risk level
    const enrichedPatients = await Promise.all(
      patients.map(async (patient) => {
        const lastScan = await Scan.findOne({ patientId: patient._id })
          .sort({ createdAt: -1 })
          .select("createdAt riskLevel")
          .lean();

        return {
          patientId: patient._id,
          name: patient.fullName,
          age: patient.age,
          lastScanDate: lastScan?.createdAt || null,
          currentRiskLevel: lastScan?.riskLevel || "unknown",
          email: patient.email,
          phone: patient.phone,
        };
      })
    );

    // Apply filter
    let filtered = enrichedPatients;
    if (filterType === "high risk") {
      filtered = enrichedPatients.filter((p) => p.currentRiskLevel === "high");
    } else if (filterType === "medium risk") {
      filtered = enrichedPatients.filter((p) => p.currentRiskLevel === "medium");
    } else if (filterType === "new patients") {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      filtered = enrichedPatients.filter((p) => new Date(p.lastScanDate) >= thirtyDaysAgo);
    }

    const totalPatients = await User.countDocuments(query);

    return {
      patients: filtered,
      pagination: {
        total: totalPatients,
        page,
        limit,
        pages: Math.ceil(totalPatients / limit),
      },
    };
  } catch (error) {
    throw error;
  }
};

/**
 * Get scan details for review
 */
export const getScanDetailsService = async (scanId) => {
  try {
    const scan = await Scan.findById(scanId)
      .populate("patientId", "fullName age email phone gender")
      .lean();

    if (!scan) throw new Error("Scan not found");

    // Normalize userAnswers: support Map, array entries, or plain object
    let userAnswers = {};
    if (scan.userAnswers) {
      if (Array.isArray(scan.userAnswers)) {
        try {
          userAnswers = Object.fromEntries(scan.userAnswers);
        } catch (e) {
          userAnswers = {};
        }
      } else if (scan.userAnswers instanceof Map) {
        userAnswers = Object.fromEntries(scan.userAnswers);
      } else if (typeof scan.userAnswers === 'object') {
        userAnswers = scan.userAnswers;
      }
    }

    return {
      scanId: scan._id,
      patientInfo: scan.patientId,
      imageUrl: scan.imageUrl,
      diagnosis: scan.aiResult?.diagnosis,
      riskLevel: scan.riskLevel,
      riskScore: scan.riskScore,
      confidence: typeof scan.aiResult?.confidence === "number" ? Math.round(scan.aiResult.confidence * 10000) / 100 : null,
      lesionType: scan.lesionType || null,
      userAnswers,
      createdAt: scan.createdAt,
    };
  } catch (error) {
    throw error;
  }
};

/**
 * Submit doctor review for a scan
 */
export const submitScanReviewService = async (
  scanId,
  doctorId,
  reviewData
) => {
  try {
    const { clinicalNotes, decision, messageToPatient } = reviewData;

    // Update scan with review
    const scan = await Scan.findByIdAndUpdate(
      scanId,
      {
        $set: {
          doctorReview: {
            doctorId,
            clinicalNotes,
            decision,
            messageToPatient,
            reviewedAt: new Date(),
          },
        },
      },
      { new: true }
    );

    if (!scan) throw new Error("Scan not found");

    // If decision is follow-up or biopsy, create/update recommendation
    if (decision === "follow-up" || decision === "biopsy") {
      const recommendation = await Recommendation.findOneAndUpdate(
        { scanId },
        {
          $set: {
            patientId: scan.patientId,
            scanId,
            status: "pending",
            recommendationType: decision === "biopsy" ? "specialist-visit" : "follow-up-scan",
            message: messageToPatient || `Doctor review: ${decision}`,
            priority: decision === "biopsy" ? "high" : "medium",
          },
        },
        { upsert: true, new: true }
      );
    }

    return { scan, success: true };
  } catch (error) {
    throw error;
  }
};
