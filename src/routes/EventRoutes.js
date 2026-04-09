// routes/eventRoutes.js
const express = require("express");
const router = express.Router();
const multer = require("multer");
const {
  createEvent,
  getAllEvents,
  getEventById,
  getEventBySlug,
  updateEvent,
  deleteEvent,
} = require("../controllers/EventController");

// Use memory storage — same as Category (s3Upload handles the actual storage)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|webp/;
    const validMime = allowed.test(file.mimetype.split("/")[1]);
    validMime
      ? cb(null, true)
      : cb(new Error("Only images allowed: jpeg, jpg, png, webp"));
  },
});

// ─── Public Routes ────────────────────────────────────────────────────────────
router.get("/", getAllEvents);
router.get("/slug/:slug", getEventBySlug);
router.get("/:id", getEventById);

// ─── Routes with S3 Image Upload ─────────────────────────────────────────────
router.post("/", upload.single("eventImage"), createEvent);
router.put("/:id", upload.single("eventImage"), updateEvent);
router.delete("/:id", deleteEvent);

module.exports = router;
