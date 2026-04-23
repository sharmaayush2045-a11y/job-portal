const express = require("express");
const Application = require("../models/Application");
const Job = require("../models/Job");
const { protect, authorizeRoles } = require("../middleware/auth");

const router = express.Router();

router.get("/my-applications", protect, authorizeRoles("candidate"), async (req, res) => {
  try {
    const applications = await Application.find({ user: req.user.id })
      .populate("job", "title company location salary")
      .sort({ createdAt: -1 });

    res.json(applications);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get("/job/:jobId", protect, authorizeRoles("employer"), async (req, res) => {
  try {
    const job = await Job.findById(req.params.jobId);

    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }

    if (job.createdBy.toString() !== req.user.id) {
      return res.status(403).json({ message: "You can only view applicants for your own jobs" });
    }

    const applications = await Application.find({ job: req.params.jobId })
      .populate("user", "name email role")
      .populate("job", "title company");

    res.json(applications);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post("/:jobId", protect, authorizeRoles("candidate"), async (req, res) => {
  try {
    const { coverLetter } = req.body;

    const job = await Job.findById(req.params.jobId);

    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }

    const existingApplication = await Application.findOne({
      job: req.params.jobId,
      user: req.user.id,
    });

    if (existingApplication) {
      return res.status(400).json({ message: "You already applied for this job" });
    }

    const application = await Application.create({
      job: req.params.jobId,
      user: req.user.id,
      coverLetter: coverLetter || "",
    });

    res.status(201).json(application);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.patch("/:id/status", protect, authorizeRoles("employer"), async (req, res) => {
  try {
    const { status } = req.body;

    if (!["pending", "reviewed", "accepted", "rejected"].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const application = await Application.findById(req.params.id).populate("job");

    if (!application) {
      return res.status(404).json({ message: "Application not found" });
    }

    if (application.job.createdBy.toString() !== req.user.id) {
      return res.status(403).json({ message: "You can only update applications for your own jobs" });
    }

    application.status = status;
    await application.save();

    res.json(application);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;