const Channel = require("../models/Channel");
const Message = require("../models/Message");

exports.createChannel = async (req, res) => {
  try {
    const { name, description, isPrivate, members } = req.body;

    if (!name) {
      return res.status(400).json({ message: "Channel name is required" });
    }

    // Create channel
    const channel = new Channel({
      name,
      description: description || "",
      isPrivate: isPrivate || false,
      createdBy: req.user.userId,
      members:
        isPrivate && members
          ? [req.user.userId, ...members]
          : [req.user.userId],
    });

    await channel.save();
    await channel.populate("createdBy members", "username email");

    res.status(201).json({
      message: "Channel created successfully",
      channel,
    });
  } catch (error) {
    console.error("Create channel error:", error);
    res
      .status(500)
      .json({ message: "Failed to create channel", error: error.message });
  }
};

exports.getChannels = async (req, res) => {
  try {
    // Get public channels and private channels where user is a member
    const channels = await Channel.find({
      $or: [
        { isPrivate: false },
        { isPrivate: true, members: req.user.userId },
      ],
    })
      .populate("createdBy members", "username email")
      .sort({ createdAt: -1 });

    res.json(channels);
  } catch (error) {
    console.error("Get channels error:", error);
    res
      .status(500)
      .json({ message: "Failed to fetch channels", error: error.message });
  }
};

exports.getChannelById = async (req, res) => {
  try {
    const channel = await Channel.findById(req.params.id).populate(
      "createdBy members",
      "username email"
    );

    if (!channel) {
      return res.status(404).json({ message: "Channel not found" });
    }

    // Check access for private channels
    if (
      channel.isPrivate &&
      !channel.members.some((m) => m._id.equals(req.user.userId))
    ) {
      return res.status(403).json({ message: "Access denied" });
    }

    res.json(channel);
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to fetch channel", error: error.message });
  }
};

exports.inviteUser = async (req, res) => {
  try {
    const { channelId, userId } = req.body;

    const channel = await Channel.findById(channelId);
    if (!channel) {
      return res.status(404).json({ message: "Channel not found" });
    }

    // Check if requester is channel creator
    if (!channel.createdBy.equals(req.user.userId)) {
      return res
        .status(403)
        .json({ message: "Only channel creator can invite members" });
    }

    // Check if user already a member
    if (channel.members.some((m) => m.equals(userId))) {
      return res.status(400).json({ message: "User is already a member" });
    }

    channel.members.push(userId);
    await channel.save();
    await channel.populate("createdBy members", "username email");

    res.json({
      message: "User invited successfully",
      channel,
    });
  } catch (error) {
    console.error("Invite user error:", error);
    res
      .status(500)
      .json({ message: "Failed to invite user", error: error.message });
  }
};

exports.removeUser = async (req, res) => {
  try {
    const { channelId, userId } = req.body;

    const channel = await Channel.findById(channelId);
    if (!channel) {
      return res.status(404).json({ message: "Channel not found" });
    }

    // Check if requester is channel creator
    if (!channel.createdBy.equals(req.user.userId)) {
      return res
        .status(403)
        .json({ message: "Only channel creator can remove members" });
    }

    channel.members = channel.members.filter((m) => !m.equals(userId));
    await channel.save();
    await channel.populate("createdBy members", "username email");

    res.json({
      message: "User removed successfully",
      channel,
    });
  } catch (error) {
    console.error("Remove user error:", error);
    res
      .status(500)
      .json({ message: "Failed to remove user", error: error.message });
  }
};

exports.deleteChannel = async (req, res) => {
  try {
    const { id } = req.params;

    const channel = await Channel.findById(id);
    if (!channel) {
      return res.status(404).json({ message: "Channel not found" });
    }

    // Check if requester is channel creator
    if (!channel.createdBy.equals(req.user.userId)) {
      return res
        .status(403)
        .json({ message: "Only channel creator can delete this channel" });
    }

    // Delete all messages in this channel
    await Message.deleteMany({ channel: id });

    // Delete the channel
    await Channel.findByIdAndDelete(id);

    res.json({
      message: "Channel deleted successfully",
    });
  } catch (error) {
    console.error("Delete channel error:", error);
    res
      .status(500)
      .json({ message: "Failed to delete channel", error: error.message });
  }
};
