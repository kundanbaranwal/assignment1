const express = require("express");
const router = express.Router();
const messageController = require("../controllers/messageController");
const authMiddleware = require("../middleware/authMiddleware");

router.get("/:channelId", authMiddleware, messageController.getMessages);
router.post("/", authMiddleware, messageController.sendMessage);
router.post("/:messageId/read", authMiddleware, messageController.markAsRead);
router.get(
  "/:channelId/history/:skip",
  authMiddleware,
  messageController.getMessageHistory
);

module.exports = router;
