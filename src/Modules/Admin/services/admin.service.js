import User from "../../../DB/models/users.model.js";
import PDFDocument from "pdfkit";

/**
 * Get all doctors with pending approval status
 */
export const getPendingDoctorsService = async (req, res) => {
  try {
    const page = req.query.page || 1;
    const limit = req.query.limit || 10;
    const skip = (page - 1) * limit;

    const doctors = await User.find({ role: "doctor", status: "pending" })
      .select("-password -otp -__v")
      .skip(skip)
      .limit(parseInt(limit))
      .sort({ createdAt: -1 });

    const totalDoctors = await User.countDocuments({ role: "doctor", status: "pending" });

    return res.status(200).json({
      success: true,
      message: "Pending doctors retrieved successfully",
      data: {
        doctors,
        pagination: {
          total: totalDoctors,
          page: parseInt(page),
          limit: parseInt(limit),
          pages: Math.ceil(totalDoctors / limit),
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Error fetching pending doctors",
      error: error.message,
    });
  }
};

/**
 * Get all doctors (all statuses)
 */
export const getAllDoctorsService = async (req, res) => {
  try {
    const page = req.query.page || 1;
    const limit = req.query.limit || 10;
    const status = req.query.status; // Filter by status: pending, approved, rejected
    const skip = (page - 1) * limit;

    const filter = { role: "doctor" };
    if (status && ["pending", "approved", "rejected"].includes(status)) {
      filter.status = status;
    }

    const doctors = await User.find(filter)
      .select("-password -otp -__v")
      .skip(skip)
      .limit(parseInt(limit))
      .sort({ createdAt: -1 });

    const totalDoctors = await User.countDocuments(filter);

    return res.status(200).json({
      success: true,
      message: "Doctors retrieved successfully",
      data: {
        doctors,
        pagination: {
          total: totalDoctors,
          page: parseInt(page),
          limit: parseInt(limit),
          pages: Math.ceil(totalDoctors / limit),
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Error fetching doctors",
      error: error.message,
    });
  }
};

/**
 * Get specific doctor details with license uploads
 */
export const getDoctorDetailsService = async (req, res) => {
  try {
    const { doctorId } = req.params;

    const doctor = await User.findById(doctorId).select("-password -otp -__v");

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    if (doctor.role !== "doctor") {
      return res.status(400).json({
        success: false,
        message: "User is not a doctor",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Doctor details retrieved successfully",
      data: { doctor },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Error fetching doctor details",
      error: error.message,
    });
  }
};

/**
 * Approve a doctor account
 */
export const approveDoctorService = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const { notes } = req.body; // Optional notes from admin

    const doctor = await User.findById(doctorId);

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    if (doctor.role !== "doctor") {
      return res.status(400).json({
        success: false,
        message: "User is not a doctor",
      });
    }

    if (doctor.status === "approved") {
      return res.status(409).json({
        success: false,
        message: "Doctor is already approved",
      });
    }

    // Update doctor status to approved
    doctor.status = "approved";
    await doctor.save();

    // TODO: Send email notification to doctor
    console.log(`Doctor ${doctorId} approved by admin. Notes: ${notes || "None"}`);

    return res.status(200).json({
      success: true,
      message: "Doctor approved successfully",
      data: {
        doctor: {
          _id: doctor._id,
          email: doctor.email,
          fullName: doctor.fullName,
          status: doctor.status,
          role: doctor.role,
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Error approving doctor",
      error: error.message,
    });
  }
};

/**
 * Reject a doctor account
 */
export const rejectDoctorService = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const { reason } = req.body; // Reason for rejection (required)

    if (!reason || reason.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "Rejection reason is required",
      });
    }

    const doctor = await User.findById(doctorId);

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    if (doctor.role !== "doctor") {
      return res.status(400).json({
        success: false,
        message: "User is not a doctor",
      });
    }

    if (doctor.status === "rejected") {
      return res.status(409).json({
        success: false,
        message: "Doctor is already rejected",
      });
    }

    // Update doctor status to rejected
    doctor.status = "rejected";
    await doctor.save();

    // TODO: Send email notification to doctor with rejection reason
    console.log(`Doctor ${doctorId} rejected by admin. Reason: ${reason}`);

    return res.status(200).json({
      success: true,
      message: "Doctor rejected successfully",
      data: {
        doctor: {
          _id: doctor._id,
          email: doctor.email,
          fullName: doctor.fullName,
          status: doctor.status,
          role: doctor.role,
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Error rejecting doctor",
      error: error.message,
    });
  }
};

/**
 * Download doctor data as PDF
 */
export const downloadDoctorDataService = async (req, res) => {
  try {

    const { doctorId } = req.params;

    const doctor = await User.findById(doctorId)
      .select("-password -otp -__v");

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    const doc = new PDFDocument();

    // Headers
    res.setHeader("Content-Type", "application/pdf");

    res.setHeader(
      "Content-Disposition",
      `attachment; filename=doctor-${doctor._id}.pdf`
    );

    // Pipe PDF to response
    doc.pipe(res);

    // PDF Content
doc.fontSize(20).text("Doctor Information", {
  align: "center",
});

doc.moveDown();

doc.fontSize(14).text(`Full Name: ${doctor.fullName || "N/A"}`);
doc.text(`Email: ${doctor.email || "N/A"}`);
doc.text(`Phone: ${doctor.phone || "N/A"}`);
doc.text(`Role: ${doctor.role || "N/A"}`);
doc.text(`Status: ${doctor.status || "N/A"}`);

doc.moveDown();

doc.text(`Specialization: ${doctor.specialization || "N/A"}`);
doc.text(`Medical License Number: ${doctor.medicalLicenseNumber || "N/A"}`);
doc.text(`Hospital: ${doctor.hospital || "N/A"}`);
doc.text(`Years Of Experience: ${doctor.yearsOfExperience || 0}`);
doc.text(`Consultation Fee: ${doctor.consultationFee || 0}`);

doc.moveDown();

doc.text(`Bio: ${doctor.bio || "N/A"}`);

doc.moveDown();

doc.text("License Uploads:");

if (doctor.licenseUploads.length > 0) {

  doctor.licenseUploads.forEach((file, index) => {
    doc.text(`${index + 1}. ${file}`);
  });

} else {

  doc.text("No uploads available");

}

doc.moveDown();

doc.text(`Created At: ${doctor.createdAt}`);

    // Finish PDF
    doc.end();

  } catch (error) {

    return res.status(500).json({
      success: false,
      message: "Error downloading doctor data",
      error: error.message,
    });

  }
};