const Message = require("../models/Message");
const Channel = require("../models/Channel");

exports.getMessages = async (req, res) => {
  try {
    const { channelId } = req.params;

    // Verify channel exists
    const channel = await Channel.findById(channelId);
    if (!channel) {
      return res.status(404).json({ message: "Channel not found" });
    }

    // Check access for private channels
    if (
      channel.isPrivate &&
      !channel.members.some((m) => m.equals(req.user.userId))
    ) {
      return res.status(403).json({ message: "Access denied" });
    }

    const messages = await Message.find({ channel: channelId })
      .populate("sender", "username email")
      .populate("readBy.userId", "username email")
      .sort({ createdAt: 1 });

    res.json(messages);
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to fetch messages", error: error.message });
  }
};

exports.sendMessage = async (req, res) => {
  try {
    const { content, channelId } = req.body;

    if (!content || !channelId) {
      return res
        .status(400)
        .json({ message: "Content and channel ID are required" });
    }

    // Verify channel exists
    const channel = await Channel.findById(channelId);
    if (!channel) {
      return res.status(404).json({ message: "Channel not found" });
    }

    // Check access for private channels
    if (
      channel.isPrivate &&
      !channel.members.some((m) => m.equals(req.user.userId))
    ) {
      return res.status(403).json({ message: "Access denied" });
    }

    const message = new Message({
      content,
      sender: req.user.userId,
      channel: channelId,
    });

    await message.save();
    await message.populate("sender", "username email");
    await message.populate("readBy.userId", "username email");

    res.status(201).json({
      message: "Message sent successfully",
      data: message,
    });
  } catch (error) {
    console.error("Send message error:", error);
    res
      .status(500)
      .json({ message: "Failed to send message", error: error.message });
  }
};

exports.markAsRead = async (req, res) => {
  try {
    const { messageId } = req.params;

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({ message: "Message not found" });
    }

    // Check if user has already read this message
    const alreadyRead = message.readBy.some((read) =>
      read.userId.equals(req.user.userId)
    );

    if (!alreadyRead) {
      message.readBy.push({
        userId: req.user.userId,
        readAt: new Date(),
      });
      await message.save();
    }

    await message.populate("sender", "username email");
    await message.populate("readBy.userId", "username");

    // Emit read receipt update to all users in the channel via socket
    const io = req.app.get("io");
    if (io) {
      io.to(message.channel.toString()).emit("message-read", {
        messageId: message._id,
        readBy: message.readBy,
      });
    }

    res.json({
      message: "Message marked as read",
      data: message,
    });
  } catch (error) {
    console.error("Mark as read error:", error);
    res.status(500).json({
      message: "Failed to mark message as read",
      error: error.message,
    });
  }
};

exports.getMessageHistory = async (req, res) => {
  try {
    const { channelId, skip } = req.params;
    const limit = 20; // Load 20 messages per request

    // Verify channel exists
    const channel = await Channel.findById(channelId);
    if (!channel) {
      return res.status(404).json({ message: "Channel not found" });
    }

    // Check access for private channels
    if (
      channel.isPrivate &&
      !channel.members.some((m) => m.equals(req.user.userId))
    ) {
      return res.status(403).json({ message: "Access denied" });
    }

    const messages = await Message.find({ channel: channelId })
      .populate("sender", "username email")
      .populate("readBy.userId", "username email")
      .sort({ createdAt: -1 })
      .skip(parseInt(skip))
      .limit(limit);

    res.json(messages.reverse());
  } catch (error) {
    res
      .status(500)
      .json({
        message: "Failed to fetch message history",
        error: error.message,
      });
  }
};
