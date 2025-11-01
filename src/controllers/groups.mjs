// Import necessary models and middleware
import GroupModel from '../models/group.mjs';
import DiscussionThreadModel from '../models/discussionThread.mjs'; // For creating threads
import MessageModel from '../models/message.mjs'; // For handling messages
import authenticateToken from '../middleware/auth.mjs'; // JWT authentication middleware

// Define the Groups controller class
const Groups = class Groups {
  constructor(app, connect) {
    this.app = app; // Express app instance
    // Get Mongoose models from the connection
    this.GroupModel = connect.model('Group', GroupModel);
    this.DiscussionThreadModel = connect.model('DiscussionThread', DiscussionThreadModel);
    this.MessageModel = connect.model('Message', MessageModel);

    this.run(); // Initialize routes when the class is instantiated
  }

  /**
   * @description Creates a new group and its associated discussion thread.
   * @route POST /groups
   * @access Private (requires authentication)
   */
  create() {
    // Route standardisée: /groups
    this.app.post('/groups', authenticateToken, async (req, res) => {
      try {
        const { userId } = req.user; // Get user ID from the JWT payload

        // 1. Create a new discussion thread document
        const newThread = new this.DiscussionThreadModel({});

        // 2. Create the group document
        const groupModel = new this.GroupModel({
          ...req.body,
          admins: [userId], // Set the creator as the initial admin
          members: [userId], // Set the creator as the initial member
          discussionThread: newThread._id // Link the thread ID
        });
        const newGroup = await groupModel.save(); // Save the group

        // 3. Update the thread with the link back to the group
        newThread.group = newGroup._id;
        await newThread.save(); // Save the thread

        // 4. Return the newly created group
        return res.status(201).json(newGroup);
      } catch (err) {
        if (err.name === 'ValidationError') {
          const errors = {};
          Object.keys(err.errors).forEach((field) => {
            errors[field] = err.errors[field].message;
          });
          console.error('[VALIDATION ERROR] /groups (create) ->', errors);
          return res.status(400).json({
            message: 'Data validation failed',
            errors
          });
        }
        console.error(`[ERROR] /groups (create) -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description (NOUVEAU) Retrieves a list of all PUBLIC groups.
   * @route GET /groups
   * @access Public
   */
  getAllPublic() {
    // Define the GET route at '/groups' (publicly accessible)
    this.app.get('/groups', async (req, res) => {
      try {
        // Find all groups where the groupType is 'public'
        const groups = await this.GroupModel.find({ groupType: 'public' })
          .populate('admins', 'firstname lastname') // Populate basic admin info
          .sort({ createdAt: -1 }); // Show newest first

        return res.status(200).json(groups);
      } catch (err) {
        console.error(`[ERROR] /groups (getAll) -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description Retrieves the details of a specific group by its ID.
   * @route GET /groups/:id
   * @access Private (requires authentication)
   */
  getById() {
    // Route standardisée: /groups/:id
    this.app.get('/groups/:id', authenticateToken, async (req, res) => {
      try {
        const { userId } = req.user; // Get the requesting user's ID

        const group = await this.GroupModel.findById(req.params.id)
          .populate('admins', 'firstname lastname avatar')
          .populate('members', 'firstname lastname avatar');

        if (!group) {
          return res.status(404).json({ message: 'Group not found' });
        }

        // Check permissions for private/secret groups
        const isMember = group.members.some(member => member.id === userId);
        if (group.groupType !== 'public' && !isMember) {
          return res.status(403).json({ message: 'Access denied to this group' });
        }

        return res.status(200).json(group);
      } catch (err) {
        console.error(`[ERROR] /groups/:id (getById) -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description Updates a group's information.
   * @route PUT /groups/:id
   * @access Private (requires authentication and admin status)
   */
  updateById() {
    // Route standardisée: /groups/:id
    this.app.put('/groups/:id', authenticateToken, async (req, res) => {
      try {
        const { userId } = req.user;
        const { id: groupId } = req.params;

        const group = await this.GroupModel.findById(groupId);
        if (!group) {
          return res.status(404).json({ message: 'Group not found' });
        }

        // Security check: Verify the user is an admin
        const isAdmin = group.admins.includes(userId);
        if (!isAdmin) {
          return res.status(403).json({ message: 'Access denied: Only admins can update the group.' });
        }

        const updates = {
          name: req.body.name,
          description: req.body.description,
          icon: req.body.icon,
          coverPhoto: req.body.coverPhoto,
          groupType: req.body.groupType,
          settings: req.body.settings
        };

        const updatedGroup = await this.GroupModel.findByIdAndUpdate(
          groupId,
          { $set: updates },
          { new: true, runValidators: true }
        );

        return res.status(200).json(updatedGroup);
      } catch (err) {
        if (err.name === 'ValidationError') {
           const errors = {};
           Object.keys(err.errors).forEach((field) => errors[field] = err.errors[field].message);
           console.error('[VALIDATION ERROR] /groups/:id (update) ->', errors);
           return res.status(400).json({ message: 'Group update validation failed', errors });
        }
        console.error(`[ERROR] /groups/:id (update) -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description (NOUVEAU) Deletes a group and its associated discussion thread.
   * @route DELETE /groups/:id
   * @access Private (requires authentication and admin status)
   */
  deleteById() {
    // Define the DELETE route at '/groups/:id' protected by authentication
    this.app.delete('/groups/:id', authenticateToken, async (req, res) => {
      try {
        const { userId } = req.user;
        const { id: groupId } = req.params;

        // 1. Find the group
        const group = await this.GroupModel.findById(groupId);
        if (!group) {
          return res.status(404).json({ message: 'Group not found' });
        }

        // 2. Check admin permissions
        const isAdmin = group.admins.includes(userId);
        if (!isAdmin) {
          return res.status(403).json({ message: 'Access denied: Only admins can delete the group.' });
        }

        // 3. Delete the group
        await this.GroupModel.findByIdAndDelete(groupId);
        
        // 4. Delete the associated discussion thread (cleanup)
        await this.DiscussionThreadModel.findByIdAndDelete(group.discussionThread);
        // (Note: This also orphans messages, a more robust cleanup might use pre-hooks)

        return res.status(200).json({ message: 'Group and associated thread deleted successfully' });
      } catch (err) {
        console.error(`[ERROR] /groups/:id (delete) -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description (NOUVEAU) Retrieves the list of members for a specific group.
   * @route GET /groups/:id/members
   * @access Private (requires authentication)
   */
  getMembers() {
    // Define the GET route at '/groups/:id/members' protected by authentication
    this.app.get('/groups/:id/members', authenticateToken, async (req, res) => {
      try {
        const { userId } = req.user;
        const { id: groupId } = req.params;

        // Find the group and populate just the members field
        const group = await this.GroupModel.findById(groupId)
          .populate('members', 'firstname lastname avatar'); // Populate members

        if (!group) {
          return res.status(404).json({ message: 'Group not found' });
        }

        // Check permissions (same as getById)
        const isMember = group.members.some(member => member.id === userId);
        if (group.groupType !== 'public' && !isMember) {
          return res.status(403).json({ message: 'Access denied to this group\'s member list' });
        }

        // Return just the populated members array
        return res.status(200).json(group.members);
      } catch (err)
      {
        console.error(`[ERROR] /groups/:id/members -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description Allows an authenticated user to join a PUBLIC group.
   * @route POST /groups/:id/join
   * @access Private (requires authentication)
   */
  joinGroup() {
    // Route standardisée: /groups/:id/join
    this.app.post('/groups/:id/join', authenticateToken, async (req, res) => {
      try {
        const { userId } = req.user;
        const { id: groupId } = req.params;

        const group = await this.GroupModel.findById(groupId);
        if (!group) {
          return res.status(404).json({ message: 'Group not found' });
        }

        if (group.groupType !== 'public') {
          return res.status(403).json({ message: 'This group is private or secret. You must be invited.' });
        }

        const updatedGroup = await this.GroupModel.findByIdAndUpdate(
          groupId,
          { $addToSet: { members: userId } }, // $addToSet ensures uniqueness
          { new: true }
        ).populate('members', 'firstname lastname avatar');

        return res.status(200).json(updatedGroup);
      } catch (err) {
        console.error(`[ERROR] /groups/:id/join -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description (NOUVEAU) Allows an authenticated user to leave a group.
   * @route POST /groups/:id/leave
   * @access Private (requires authentication)
   */
  leaveGroup() {
    // Define the POST route at '/groups/:id/leave' protected by authentication
    this.app.post('/groups/:id/leave', authenticateToken, async (req, res) => {
      try {
        const { userId } = req.user;
        const { id: groupId } = req.params;

        // 1. Find the group
        const group = await this.GroupModel.findById(groupId);
        if (!group) {
          return res.status(404).json({ message: 'Group not found' });
        }

        // 2. Check if user is a member
        const isMember = group.members.includes(userId);
        if (!isMember) {
          return res.status(400).json({ message: 'You are not a member of this group.' });
        }

        // 3. Business Logic: Prevent last admin from leaving
        const isAdmin = group.admins.includes(userId);
        if (isAdmin && group.admins.length === 1) {
          return res.status(400).json({ message: 'You are the last admin. Please transfer ownership or delete the group.' });
        }

        // 4. Remove the user from members and (if applicable) admins arrays
        const updatedGroup = await this.GroupModel.findByIdAndUpdate(
          groupId,
          { $pull: { members: userId, admins: userId } }, // $pull removes all instances
          { new: true }
        );

        return res.status(200).json({ message: 'Successfully left the group', group: updatedGroup });
      } catch (err) {
        console.error(`[ERROR] /groups/:id/leave -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }


  // --- Discussion Thread Routes (managed within Groups controller) ---

  /**
   * @description Retrieves all messages from a specific group's discussion thread.
   * @route GET /groups/:id/messages
   * @access Private (requires authentication)
   */
  getMessages() {
    // Route standardisée: /groups/:id/messages
    this.app.get('/groups/:id/messages', authenticateToken, async (req, res) => {
      try {
        const { userId } = req.user;

        const group = await this.GroupModel.findById(req.params.id);
        if (!group) {
          return res.status(404).json({ message: 'Group not found' });
        }

        const isMember = group.members.includes(userId);
        if (group.groupType !== 'public' && !isMember) {
            return res.status(403).json({ message: 'Access denied to this group\'s messages.' });
        }

        const messages = await this.MessageModel.find({ thread: group.discussionThread })
          .populate('author', 'firstname lastname avatar')
          .populate('parentMessage', 'content author')
          .sort({ createdAt: 'asc' });

        return res.status(200).json(messages);
      } catch (err) {
        console.error(`[ERROR] /groups/:id/messages (get) -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description Posts a new message to a specific group's discussion thread.
   * @route POST /groups/:id/messages
   * @access Private (requires authentication, member status, respects group settings)
   */
  postMessage() {
    // Route standardisée: /groups/:id/messages
    this.app.post('/groups/:id/messages', authenticateToken, async (req, res) => {
      try {
        const { userId } = req.user;
        const { content, parentMessage } = req.body;
        const { id: groupId } = req.params;

        const group = await this.GroupModel.findById(groupId);
        if (!group) {
          return res.status(404).json({ message: 'Group not found' });
        }

        const isMember = group.members.includes(userId);
        if (!isMember) {
          return res.status(403).json({ message: 'You are not a member of this group.' });
        }

        const isAdmin = group.admins.includes(userId);
        if (!group.settings.membersCanPost && !isAdmin) {
          return res.status(403).json({ message: 'Only admins can post in this group.' });
        }

        const message = new this.MessageModel({
          thread: group.discussionThread,
          author: userId,
          content: content,
          parentMessage: parentMessage || null
        });
        await message.save();

        const populatedMessage = await this.MessageModel.findById(message._id)
          .populate('author', 'firstname lastname avatar');

        return res.status(201).json(populatedMessage);
      } catch (err) {
        if (err.name === 'ValidationError') {
           const errors = {};
           Object.keys(err.errors).forEach((field) => errors[field] = err.errors[field].message);
           console.error('[VALIDATION ERROR] /groups/:id/messages (post) ->', errors);
           return res.status(400).json({ message: 'Message validation failed', errors });
        }
        console.error(`[ERROR] /groups/:id/messages (post) -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * Initializes all routes defined in this controller.
   */
  run() {
    // Group routes
    this.create();        // POST /groups
    this.getAllPublic();  // GET /groups
    this.getById();       // GET /groups/:id
    this.updateById();    // PUT /groups/:id
    this.deleteById();    // DELETE /groups/:id

    // Member routes
    this.joinGroup();     // POST /groups/:id/join
    this.leaveGroup();    // POST /groups/:id/leave (NOUVEAU)
    this.getMembers();    // GET /groups/:id/members (NOUVEAU)

    // Discussion routes (still part of the group controller)
    this.getMessages();   // GET /groups/:id/messages
    this.postMessage();   // POST /groups/:id/messages
  }
};

// Export the Groups class
export default Groups;