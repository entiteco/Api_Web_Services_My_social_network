// src/controllers/messages.mjs

import MessageModel from '../models/message.mjs';
import authenticateToken from '../middleware/auth.mjs';

const Messages = class Messages {
  constructor(app, connect) {
    this.app = app;
    // Get Mongoose model from the connection
    this.MessageModel = connect.model('Message', MessageModel);
    this.run(); // Initialize routes
  }

  /**
   * @description Updates a message.
   * Requires authentication. User must be the author of the message.
   * @route PUT /thread/messages/:messageId
   * @access Private (Author only)
   */
  updateMessage() {
    this.app.put('/thread/messages/:messageId', authenticateToken, async (req, res) => {
      try {
        const { userId } = req.user; // Get user ID from JWT
        const { messageId } = req.params; // Get message ID from URL
        const { content } = req.body; // Get new content from body

        if (!content) {
          return res.status(400).json({ message: 'Content is required.' });
        }

        // 1. Find the message
        const message = await this.MessageModel.findById(messageId);
        if (!message) {
          return res.status(404).json({ message: 'Message not found.' });
        }

        // 2. Check permissions (User must be the author)
        // .toString() is crucial as message.author is an ObjectId
        if (message.author.toString() !== userId) {
          return res.status(403).json({ message: 'Access denied: You are not the author of this message.' });
        }

        // 3. Update the message content and save
        message.content = content;
        // We manually set updatedAt because findById/save doesn't trigger
        // the same middleware as findByIdAndUpdate.
        // Or, if your schema has timestamps, .save() should update it.
        await message.save(); 

        // 4. Populate author details for the response
        const populatedMessage = await this.MessageModel.findById(message._id)
          .populate('author', 'firstname lastname avatar');

        return res.status(200).json(populatedMessage);

      } catch (err) {
        if (err.name === 'ValidationError') {
           const errors = {};
           Object.keys(err.errors).forEach((field) => errors[field] = err.errors[field].message);
           console.error('[VALIDATION ERROR] /thread/messages/:messageId (put) ->', errors);
           return res.status(400).json({ message: 'Message validation failed', errors });
        }
        console.error(`[ERROR] /thread/messages/:messageId (put) -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description Deletes a message.
   * Requires authentication. User must be the author.
   * @route DELETE /thread/messages/:messageId
   * @access Private (Author only)
   */
  deleteMessage() {
    this.app.delete('/thread/messages/:messageId', authenticateToken, async (req, res) => {
      try {
        const { userId } = req.user; // Get user ID from JWT
        const { messageId } = req.params; // Get message ID from URL

        // 1. Find the message
        const message = await this.MessageModel.findById(messageId);
        if (!message) {
          return res.status(404).json({ message: 'Message not found.' });
        }

        // 2. Check permissions
        // Note: A real-world app would also let group/event admins delete messages,
        // but that requires more complex logic (checking group/event ownership).
        // For now, only the author can delete.
        if (message.author.toString() !== userId) {
          return res.status(403).json({ message: 'Access denied: You are not the author of this message.' });
        }

        // 3. Delete the message
        await this.MessageModel.findByIdAndDelete(messageId);
        
        // Note: This leaves "orphan" replies (replies whose parentMessage is now deleted).
        // A more complex implementation might delete all children or set their parentMessage to null.

        return res.status(200).json({ message: 'Message deleted successfully.' });

      } catch (err) {
        console.error(`[ERROR] /thread/messages/:messageId (delete) -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * Initializes all routes defined in this controller.
   */
  run() {
    this.updateMessage();
    this.deleteMessage();
  }
};

// Export the Messages class
export default Messages;