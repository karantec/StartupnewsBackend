// controllers/EventController.js
const Event = require("../models/EventModel");
const { uploadToS3, deleteFromS3 } = require("../utils/s3Upload");

// ─── CREATE ───────────────────────────────────────────────────────────────────
exports.createEvent = async (req, res) => {
  try {
    const {
      title,
      slug,
      location,
      eventDate,
      eventTime,
      excerpt,
      description,
      externalUrl,
      status,
      imageUrl,
    } = req.body;

    // Check duplicate slug
    const existing = await Event.findOne({ slug });
    if (existing) {
      return res
        .status(400)
        .json({ success: false, message: "Slug already exists" });
    }

    const eventData = {
      title,
      slug,
      location,
      eventDate: new Date(eventDate),
      eventTime: eventTime || "",
      excerpt: excerpt || "",
      description: description || "",
      externalUrl: externalUrl || "",
      status: status || "upcoming",
    };

    // Priority 1: file upload → push to S3
    if (req.file) {
      const { url, key } = await uploadToS3(req.file, "events");
      eventData.eventImage = { url, key };
    }
    // Priority 2: direct image URL provided (no S3 key needed)
    else if (imageUrl) {
      eventData.eventImage = { url: imageUrl, key: null };
    }

    const event = await Event.create(eventData);

    res.status(201).json({
      success: true,
      message: "Event created successfully",
      data: event,
    });
  } catch (error) {
    console.error("Create event error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ─── GET ALL ──────────────────────────────────────────────────────────────────
exports.getAllEvents = async (req, res) => {
  try {
    const {
      search = "",
      status,
      location,
      sortBy = "eventDate",
      order = "desc",
    } = req.query;

    const filter = {};

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: "i" } },
        { slug: { $regex: search, $options: "i" } },
        { location: { $regex: search, $options: "i" } },
      ];
    }

    if (status && status !== "all") filter.status = status;
    if (location) filter.location = { $regex: location, $options: "i" };

    const sortOrder = order === "asc" ? 1 : -1;

    const events = await Event.find(filter).sort({ [sortBy]: sortOrder });

    res.status(200).json({
      success: true,
      data: events,
      total: events.length,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ─── GET BY ID ────────────────────────────────────────────────────────────────
exports.getEventById = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res
        .status(404)
        .json({ success: false, message: "Event not found" });
    }
    res.status(200).json({ success: true, data: event });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ─── GET BY SLUG ──────────────────────────────────────────────────────────────
exports.getEventBySlug = async (req, res) => {
  try {
    const event = await Event.findOne({ slug: req.params.slug });
    if (!event) {
      return res
        .status(404)
        .json({ success: false, message: "Event not found" });
    }
    res.status(200).json({ success: true, data: event });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ─── UPDATE ───────────────────────────────────────────────────────────────────
exports.updateEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res
        .status(404)
        .json({ success: false, message: "Event not found" });
    }

    const {
      title,
      slug,
      location,
      eventDate,
      eventTime,
      excerpt,
      description,
      externalUrl,
      status,
      imageUrl,
    } = req.body;

    // Slug conflict check
    if (slug && slug !== event.slug) {
      const slugExists = await Event.findOne({
        slug,
        _id: { $ne: req.params.id },
      });
      if (slugExists) {
        return res
          .status(400)
          .json({ success: false, message: "Slug already in use" });
      }
    }

    // New file uploaded → delete old S3 object, upload new one
    if (req.file) {
      if (event.eventImage?.key) {
        await deleteFromS3(event.eventImage.key);
      }
      const { url, key } = await uploadToS3(req.file, "events");
      event.eventImage = { url, key };
    }
    // Direct URL provided
    else if (imageUrl) {
      if (event.eventImage?.key) {
        await deleteFromS3(event.eventImage.key);
      }
      event.eventImage = { url: imageUrl, key: null };
    }

    if (title !== undefined) event.title = title;
    if (slug !== undefined) event.slug = slug;
    if (location !== undefined) event.location = location;
    if (eventDate !== undefined) event.eventDate = new Date(eventDate);
    if (eventTime !== undefined) event.eventTime = eventTime;
    if (excerpt !== undefined) event.excerpt = excerpt;
    if (description !== undefined) event.description = description;
    if (externalUrl !== undefined) event.externalUrl = externalUrl;
    if (status !== undefined) event.status = status;

    await event.save();

    res.status(200).json({
      success: true,
      message: "Event updated successfully",
      data: event,
    });
  } catch (error) {
    console.error("Update event error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ─── DELETE ───────────────────────────────────────────────────────────────────
exports.deleteEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res
        .status(404)
        .json({ success: false, message: "Event not found" });
    }

    // Delete image from S3 if it was uploaded there
    if (event.eventImage?.key) {
      await deleteFromS3(event.eventImage.key);
    }

    await event.deleteOne();

    res
      .status(200)
      .json({ success: true, message: "Event deleted successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
