const express = require("express");
const router = express.Router();
const channelController = require("../controllers/channelController");
const authMiddleware = require("../middleware/authMiddleware");

router.post("/", authMiddleware, channelController.createChannel);
router.get("/", authMiddleware, channelController.getChannels);
router.get("/:id", authMiddleware, channelController.getChannelById);
router.post("/invite", authMiddleware, channelController.inviteUser);
router.post("/remove", authMiddleware, channelController.removeUser);
router.delete("/:id", authMiddleware, channelController.deleteChannel);

module.exports = router;
