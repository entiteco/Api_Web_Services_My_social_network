// Import necessary models and middleware
import EventModel from '../models/event.mjs'; // Schema/Model for Events
import GroupModel from '../models/group.mjs'; // Schema/Model for Groups
import DiscussionThreadModel from '../models/discussionThread.mjs'; // Schema/Model for Discussion Threads
import MessageModel from '../models/message.mjs'; // Schema/Model for Messages
import ShoppingListItemModel from '../models/shoppingListItem.mjs'; // Schema/Model for Shopping List Items (Bonus)
import CarpoolOfferModel from '../models/carpoolOffer.mjs'; // Schema/Model for Carpool Offers (Bonus)
import PhotoAlbumModel from '../models/photoAlbum.mjs'; // Schema/Model for Photo Albums
import PhotoModel from '../models/photo.mjs'; // Schema/Model for individual Photos
import PollModel from '../models/poll.mjs'; // Schema/Model for Polls
import PollResponseModel from '../models/pollResponse.mjs'; // Schema/Model for Poll Responses
import TicketTypeModel from '../models/ticketType.mjs'; // Schema/Model for Ticket Types
import PurchasedTicketModel from '../models/purchasedTicket.mjs'; // Schema/Model for Purchased Tickets
import authenticateToken from '../middleware/auth.mjs'; // JWT authentication middleware
import PhotoAlbumsController from './photoAlbums.mjs'; // To create photo album on event creation

// Define the Events controller class
const Events = class Events {
  constructor(app, connect) {
    this.app = app; // Express app instance
    // Get Mongoose models from the connection
    this.EventModel = connect.model('Event', EventModel);
    this.GroupModel = connect.model('Group', GroupModel);
    this.DiscussionThreadModel = connect.model('DiscussionThread', DiscussionThreadModel);
    this.MessageModel = connect.model('Message', MessageModel);
    this.ShoppingListItemModel = connect.model('ShoppingListItem', ShoppingListItemModel);
    this.CarpoolOfferModel = connect.model('CarpoolOffer', CarpoolOfferModel);
    this.PhotoAlbumModel = connect.model('PhotoAlbum', PhotoAlbumModel);
    this.PhotoModel = connect.model('Photo', PhotoModel);
    this.PollModel = connect.model('Poll', PollModel);
    this.PollResponseModel = connect.model('PollResponse', PollResponseModel);
    this.TicketTypeModel = connect.model('TicketType', TicketTypeModel);
    this.PurchasedTicketModel = connect.model('PurchasedTicket', PurchasedTicketModel);
    // Instantiate PhotoAlbumsController to use its methods
    this.photoAlbumsController = new PhotoAlbumsController(app, connect);

    this.run(); // Initialize routes when the class is instantiated
  }

  /**
   * @description Creates a new standalone event, along with its discussion thread and photo album.
   * The authenticated user automatically becomes the first organizer.
   * @route POST /events
   * @access Private (requires authentication)
   */
  create() {
    // Define the POST route at '/events' protected by authentication
    this.app.post('/events', authenticateToken, async (req, res) => {
      try {
        const { userId } = req.user; // Get user ID from the JWT payload
        const newThread = new this.DiscussionThreadModel({}); // Create thread doc (in memory)
        const eventModel = new this.EventModel({
          ...req.body, // Spread event details from the request body
          organizers: [userId], // Set the creator as the initial organizer
          discussionThread: newThread._id // Link the thread ID
        });
        const newEvent = await eventModel.save(); // Save the event to DB
        newThread.event = newEvent._id; // Add link back to event in thread
        await newThread.save(); // Save the thread to DB
        await this.photoAlbumsController.createAlbumForEvent(newEvent._id); // Create associated photo album
        return res.status(201).json(newEvent); // Return the newly created event
      } catch (err) {
        if (err.name === 'ValidationError') {
          const errors = {};
          Object.keys(err.errors).forEach((field) => { errors[field] = err.errors[field].message; });
          console.error('[VALIDATION ERROR] /events (create) ->', errors);
          return res.status(400).json({ message: 'Data validation failed', errors });
        }
        console.error(`[ERROR] /events (create) -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description Creates a new event linked to a specific group.
   * Auto-invites all group members as event participants.
   * Requires user to be an admin or a member with creation permissions.
   * @route POST /groups/:groupId/events
   * @access Private (requires authentication and group membership/permission)
   */
  createFromGroup() {
    // Define the POST route at '/groups/:groupId/events' protected by auth
    this.app.post('/groups/:groupId/events', authenticateToken, async (req, res) => {
      try {
        const { userId } = req.user; // Get user ID from token
        const { groupId } = req.params; // Get group ID from URL

        // 1. Find the group
        const group = await this.GroupModel.findById(groupId);
        if (!group) {
          return res.status(404).json({ message: 'Group not found' });
        }

        // 2. Check permissions
        const isAdmin = group.admins.includes(userId);
        const isMember = group.members.includes(userId);
        const canMembersCreate = group.settings.membersCanCreateEvents;

        // User must be an admin, OR a member with creation rights
        if (!isAdmin && (!isMember || !canMembersCreate)) {
          return res.status(403).json({ message: 'You do not have permission to create events in this group.' });
        }

        // 3. Create a new discussion thread
        const newThread = new this.DiscussionThreadModel({});

        // 4. Create the new event
        const eventModel = new this.EventModel({
          ...req.body, // Spread event details from request body (name, description, dates...)
          organizers: [userId], // The creator is the organizer
          discussionThread: newThread._id, // Link the new thread
          group: groupId, // <-- Link the event to the group
          // Specifications: Auto-invite all members from the group
          participants: [...group.members] // <-- Set participants to the group's member list
        });

        const newEvent = await eventModel.save(); // Save the event

        // 5. Update the thread with the event ID and create the photo album
        newThread.event = newEvent._id;
        await newThread.save();
        await this.photoAlbumsController.createAlbumForEvent(newEvent._id);

        // 6. Return the newly created event
        return res.status(201).json(newEvent);

      } catch (err) {
        // Handle validation errors
        if (err.name === 'ValidationError') {
          const errors = {};
          Object.keys(err.errors).forEach((field) => { errors[field] = err.errors[field].message; });
          console.error('[VALIDATION ERROR] /groups/:groupId/events (create) ->', errors);
          return res.status(400).json({ message: 'Data validation failed', errors });
        }
        // Handle other errors
        console.error(`[ERROR] /groups/:groupId/events (create) -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description Retrieves a list of all PUBLIC events.
   * This route is public and does not require authentication.
   * @route GET /events
   * @access Public
   */
  getAllPublicEvents() {
    // Define the GET route at '/events' (no auth middleware)
    this.app.get('/events', async (req, res) => {
      try {
        // Find all events where 'isPublic' is true
        const events = await this.EventModel.find({ isPrivate: false })
          .populate('organizers', 'firstname lastname avatar') // Show basic info about organizers
          .sort({ startDate: 'asc' }); // Sort by start date (upcoming first)

        // Return the list of events
        return res.status(200).json(events);
      } catch (err) {
        console.error(`[ERROR] /events (getAllPublic) -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description Retrieves details for a specific event by its ID.
   * @route GET /events/:id
   * @access Private (requires authentication)
   */
  getById() {
    this.app.get('/events/:id', authenticateToken, async (req, res) => {
      try {
        const { userId } = req.user;
        const event = await this.EventModel.findById(req.params.id)
          .populate('organizers', 'firstname lastname avatar')
          .populate('participants', 'firstname lastname avatar');
        if (!event) return res.status(404).json({ message: 'Event not found' });
        
        // Check permissions for private events
        const isOrganizer = event.organizers.some(org => org.id === userId);
        const isParticipant = event.participants.some(p => p.id === userId);
        if (event.isPrivate && !isOrganizer && !isParticipant) {
          return res.status(403).json({ message: 'You do not have access to this private event.' });
        }
        return res.status(200).json(event);
      } catch (err) {
        console.error(`[ERROR] /events/:id -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description Allows an authenticated user to join (become a participant) an event.
   * @route POST /events/:id/join
   * @access Private (requires authentication)
   */
  joinEvent() {
    this.app.post('/events/:id/join', authenticateToken, async (req, res) => {
      try {
        const eventId = req.params.id;
        const { userId } = req.user;
        const updatedEvent = await this.EventModel.findByIdAndUpdate(
          eventId,
          { $addToSet: { participants: userId } }, // Add user ID to participants array
          { new: true } // Return the modified document
        );
        if (!updatedEvent) return res.status(404).json({ message: 'Event not found' });
        return res.status(200).json(updatedEvent); // Return updated event
      } catch (err) {
        console.error(`[ERROR] /events/:id/join -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description Updates an event's details.
   * @route PUT /events/:id
   * @access Private (requires authentication and organizer status)
   */
  updateById() {
    this.app.put('/events/:id', authenticateToken, async (req, res) => {
      try {
        const { userId } = req.user;
        const { id: eventId } = req.params;
        const event = await this.EventModel.findById(eventId);
        if (!event) return res.status(404).json({ message: 'Event not found' });
        
        // Security check: Only organizers can update
        const isOrganizer = event.organizers.includes(userId);
        if (!isOrganizer) {
          return res.status(403).json({ message: 'Access denied: Only organizers can update this event.' });
        }
        
        // Prevent disallowed modifications
        delete req.body.organizers;
        delete req.body.participants;
        delete req.body.discussionThread;
        
        // Update the event
        const updatedEvent = await this.EventModel.findByIdAndUpdate(
          eventId,
          req.body, // Apply updates from request body
          { new: true, runValidators: true } // Return updated doc, run schema validators
        );
        return res.status(200).json(updatedEvent);
      } catch (err) {
         if (err.name === 'ValidationError') {
           const errors = {};
           Object.keys(err.errors).forEach((field) => errors[field] = err.errors[field].message);
           console.error('[VALIDATION ERROR] /events/:id (update) ->', errors);
           return res.status(400).json({ message: 'Event update validation failed', errors });
         }
        console.error(`[ERROR] /events/:id (update) -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description Deletes an event and all associated data (cascading delete).
   * @route DELETE /events/:id
   * @access Private (requires authentication and organizer status)
   */
  deleteById() {
    this.app.delete('/events/:id', authenticateToken, async (req, res) => {
      try {
        const { userId } = req.user;
        const { id: eventId } = req.params;

        // 1. Find the event
        const event = await this.EventModel.findById(eventId);
        if (!event) return res.status(404).json({ message: 'Event not found' });

        // 2. Security check: Only organizers can delete
        const isOrganizer = event.organizers.includes(userId);
        if (!isOrganizer) {
          return res.status(403).json({ message: 'Access denied: Only organizers can delete this event.' });
        }

        // --- CASCADING DELETE LOGIC ---
        const threadId = event.discussionThread;
        const album = await this.PhotoAlbumModel.findOne({ event: eventId });
        const polls = await this.PollModel.find({ event: eventId });
        const pollIds = polls.map(p => p._id);

        // Perform deletions
        await Promise.all([
          threadId ? this.MessageModel.deleteMany({ thread: threadId }) : Promise.resolve(),
          threadId ? this.DiscussionThreadModel.findByIdAndDelete(threadId) : Promise.resolve(),
          album ? this.PhotoModel.deleteMany({ album: album._id }) : Promise.resolve(),
          album ? this.PhotoAlbumModel.findByIdAndDelete(album._id) : Promise.resolve(),
          pollIds.length > 0 ? this.PollResponseModel.deleteMany({ poll: { $in: pollIds } }) : Promise.resolve(),
          pollIds.length > 0 ? this.PollModel.deleteMany({ _id: { $in: pollIds } }) : Promise.resolve(),
          this.TicketTypeModel.deleteMany({ event: eventId }),
          this.PurchasedTicketModel.deleteMany({ event: eventId }),
          this.ShoppingListItemModel.deleteMany({ event: eventId }),
          this.CarpoolOfferModel.deleteMany({ event: eventId }),
        ]);
        // --- END CASCADING DELETE ---

        // 3. Finally, delete the event
        await this.EventModel.findByIdAndDelete(eventId);

        return res.status(200).json({ message: 'Event and all associated data deleted successfully.' });
      } catch (err) {
        console.error(`[ERROR] /events/:id (delete) -> ${err}`);
        return res.status(500).json({ message: 'Server error during event deletion' });
      }
    });
  }

  // --- DISCUSSION MESSAGES ---

  /**
   * @description Retrieves all messages for an event's discussion thread.
   * @route GET /events/:id/messages
   * @access Private
   */
  getMessages() {
    this.app.get('/events/:id/messages', authenticateToken, async (req, res) => {
      try {
        const { userId } = req.user;
        const event = await this.EventModel.findById(req.params.id);
        if (!event) return res.status(404).json({ message: 'Event not found' });
        
        // Permission check
        const isOrganizer = event.organizers.includes(userId);
        const isParticipant = event.participants.includes(userId);
        if (event.isPrivate && !isOrganizer && !isParticipant) {
          return res.status(403).json({ message: 'Access denied to this event\'s messages.' });
        }
        
        // Find messages
        const messages = await this.MessageModel.find({ thread: event.discussionThread })
          .populate('author', 'firstname lastname avatar')
          .populate('parentMessage', 'content author')
          .sort({ createdAt: 'asc' });
        return res.status(200).json(messages);
      } catch (err) {
        console.error(`[ERROR] /events/:id/messages (get) -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description Posts a new message to an event's discussion thread.
   * @route POST /events/:id/messages
   * @access Private (organizer or participant)
   */
  postMessage() {
    this.app.post('/events/:id/messages', authenticateToken, async (req, res) => {
      try {
        const { userId } = req.user;
        const { content, parentMessage } = req.body;
        const event = await this.EventModel.findById(req.params.id);
        if (!event) return res.status(404).json({ message: 'Event not found' });
        
        // Permission check
        const isOrganizer = event.organizers.includes(userId);
        const isParticipant = event.participants.includes(userId);
        if (!isOrganizer && !isParticipant) {
          return res.status(403).json({ message: 'Only participants and organizers can post messages.' });
        }
        
        // Create and save message
        const message = new this.MessageModel({
          thread: event.discussionThread,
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
           console.error('[VALIDATION ERROR] /events/:id/messages (post) ->', errors);
           return res.status(400).json({ message: 'Message validation failed', errors });
        }
        console.error(`[ERROR] /events/:id/messages (post) -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  // --- SHOPPING LIST ---

  /**
   * @description Retrieves the shopping list for a specific event.
   * @route GET /events/:eventId/shopping-list
   * @access Private
   */
  getShoppingList() {
    this.app.get('/events/:eventId/shopping-list', authenticateToken, async (req, res) => {
      try {
        const { eventId } = req.params;
        const { userId } = req.user;
        
        // 1. Find event and check permissions/feature status
        const event = await this.EventModel.findById(eventId);
        if (!event) return res.status(404).json({ message: 'Event not found' });
        if (!event.shoppingListEnabled) {
            return res.status(400).json({ message: 'Shopping list is not enabled for this event.' });
        }
        const isOrganizer = event.organizers.includes(userId);
        const isParticipant = event.participants.includes(userId);
        if (event.isPrivate && !isOrganizer && !isParticipant) {
          return res.status(403).json({ message: 'Access denied to this event\'s shopping list.' });
        }
        
        // 2. Find items
        const items = await this.ShoppingListItemModel.find({ event: eventId })
          .populate('user', 'firstname lastname avatar')
          .sort({ createdAt: 'asc' });
        return res.status(200).json(items);
      } catch (err) {
        console.error(`[ERROR] /events/:eventId/shopping-list (get) -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description Adds an item to the event's shopping list.
   * @route POST /events/:eventId/shopping-list
   * @access Private (organizer or participant)
   */
  addItemToShoppingList() {
    this.app.post('/events/:eventId/shopping-list', authenticateToken, async (req, res) => {
      try {
        const { eventId } = req.params;
        const { userId } = req.user;
        const { itemName, quantity, arrivalTime } = req.body;
        
        // 1. Find event and check permissions/feature status
        const event = await this.EventModel.findById(eventId);
        if (!event) return res.status(404).json({ message: 'Event not found' });
        if (!event.shoppingListEnabled) {
            return res.status(400).json({ message: 'Shopping list is not enabled for this event.' });
        }
        const isOrganizer = event.organizers.includes(userId);
        const isParticipant = event.participants.includes(userId);
        if (!isOrganizer && !isParticipant) {
          return res.status(403).json({ message: 'Only participants or organizers can add items.' });
        }
        
        // 2. Create and save item
        const newItem = new this.ShoppingListItemModel({
          event: eventId,
          user: userId,
          itemName,
          quantity,
          arrivalTime
        });
        await newItem.save();
        const populatedItem = await this.ShoppingListItemModel.findById(newItem._id)
          .populate('user', 'firstname lastname avatar');
        return res.status(201).json(populatedItem);
      } catch (err) {
        // Handle unique constraint violation
        if (err.code === 11000) {
          return res.status(409).json({ message: `Item "${req.body.itemName}" is already on the shopping list for this event.` });
        }
        // Handle validation errors
        if (err.name === 'ValidationError') {
           const errors = {};
           Object.keys(err.errors).forEach((field) => errors[field] = err.errors[field].message);
           console.error('[VALIDATION ERROR] /events/:eventId/shopping-list (post) ->', errors);
           return res.status(400).json({ message: 'Item validation failed', errors });
        }
        console.error(`[ERROR] /events/:eventId/shopping-list (post) -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description (NEW) Updates an item on the shopping list.
   * @route PUT /shopping-list/:itemId
   * @access Private (Author or Organizer only)
   */
  updateShoppingListItem() {
    this.app.put('/shopping-list/:itemId', authenticateToken, async (req, res) => {
      try {
        const { itemId } = req.params;
        const { userId } = req.user;
        // On ne peut mettre à jour que la quantité et l'heure (pas le nom, qui est unique)
        const { quantity, arrivalTime } = req.body;

        // 1. Trouver l'article et son événement pour les permissions
        const item = await this.ShoppingListItemModel.findById(itemId)
          .populate({
            path: 'event',
            select: 'organizers' // On a besoin des organisateurs de l'événement
          });

        if (!item || !item.event) {
          return res.status(404).json({ message: 'Shopping list item or associated event not found.' });
        }

        // 2. Vérifier les permissions (Auteur OU Organisateur)
        const isAuthor = item.user.toString() === userId;
        const isOrganizer = item.event.organizers.includes(userId);

        if (!isAuthor && !isOrganizer) {
          return res.status(403).json({ message: 'Access denied: Only the author or an event organizer can update this item.' });
        }

        // 3. Appliquer les mises à jour
        if (quantity !== undefined) {
          item.quantity = quantity;
        }
        if (arrivalTime) {
          item.arrivalTime = arrivalTime;
        }

        await item.save(); // .save() exécute les validateurs

        // 4. Renvoyer l'article mis à jour
        const populatedItem = await this.ShoppingListItemModel.findById(item._id)
          .populate('user', 'firstname lastname avatar');
        
        return res.status(200).json(populatedItem);

      } catch (err) {
        if (err.name === 'ValidationError') {
           const errors = {};
           Object.keys(err.errors).forEach((field) => errors[field] = err.errors[field].message);
           return res.status(400).json({ message: 'Item update validation failed', errors });
        }
        console.error(`[ERROR] PUT /shopping-list/:itemId -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description (NEW) Deletes an item from the shopping list.
   * @route DELETE /shopping-list/:itemId
   * @access Private (Author or Organizer only)
   */
  deleteShoppingListItem() {
    this.app.delete('/shopping-list/:itemId', authenticateToken, async (req, res) => {
      try {
        const { itemId } = req.params;
        const { userId } = req.user;

        // 1. Trouver l'article et son événement
        const item = await this.ShoppingListItemModel.findById(itemId)
          .populate({
            path: 'event',
            select: 'organizers'
          });

        if (!item || !item.event) {
          return res.status(404).json({ message: 'Shopping list item or associated event not found.' });
        }

        // 2. Vérifier les permissions (Auteur OU Organisateur)
        const isAuthor = item.user.toString() === userId;
        const isOrganizer = item.event.organizers.includes(userId);

        if (!isAuthor && !isOrganizer) {
          return res.status(403).json({ message: 'Access denied: Only the author or an event organizer can delete this item.' });
        }

        // 3. Supprimer l'article
        await this.ShoppingListItemModel.findByIdAndDelete(itemId);

        return res.status(200).json({ message: 'Item deleted from shopping list successfully.' });

      } catch (err) {
        console.error(`[ERROR] DELETE /shopping-list/:itemId -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

// --- CARPOOLING ---

  /**
   * @description Retrieves carpool offers for a specific event.
   * @route GET /events/:eventId/carpool-offers
   * @access Private
   */
  getCarpoolOffers() {
    this.app.get('/events/:eventId/carpool-offers', authenticateToken, async (req, res) => {
      try {
        const { eventId } = req.params;
        const { userId } = req.user;
        
        // 1. Find event and check permissions/feature status
        const event = await this.EventModel.findById(eventId);
        if (!event) return res.status(404).json({ message: 'Event not found' });
        if (!event.carpoolingEnabled) {
            return res.status(400).json({ message: 'Carpooling is not enabled for this event.' });
        }
        const isOrganizer = event.organizers.includes(userId);
        const isParticipant = event.participants.includes(userId);
        if (event.isPrivate && !isOrganizer && !isParticipant) {
          return res.status(403).json({ message: 'Access denied to this event\'s carpool offers.' });
        }
        
        // 2. Find offers
        const offers = await this.CarpoolOfferModel.find({ event: eventId })
          .populate('driver', 'firstname lastname avatar')
          .sort({ createdAt: 'desc' });
        return res.status(200).json(offers);
      } catch (err) {
        console.error(`[ERROR] /events/:eventId/carpool-offers (get) -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description Creates a new carpool offer for an event.
   * @route POST /events/:eventId/carpool-offers
   * @access Private (organizer or participant)
   */
  createCarpoolOffer() {
    this.app.post('/events/:eventId/carpool-offers', authenticateToken, async (req, res) => {
      try {
        const { eventId } = req.params;
        const { userId } = req.user;
        const { departureLocation, departureTime, price, availableSeats, maxDetourMinutes } = req.body;
        
        // 1. Find event and check permissions/feature status
        const event = await this.EventModel.findById(eventId);
        if (!event) return res.status(404).json({ message: 'Event not found' });
        if (!event.carpoolingEnabled) {
            return res.status(400).json({ message: 'Carpooling is not enabled for this event.' });
        }
        const isOrganizer = event.organizers.includes(userId);
        const isParticipant = event.participants.includes(userId);
        if (!isOrganizer && !isParticipant) {
          return res.status(403).json({ message: 'Only participants or organizers can offer carpooling.' });
        }
        
        // 2. Create and save offer
        const newOffer = new this.CarpoolOfferModel({
          event: eventId,
          driver: userId,
          departureLocation,
          departureTime,
          price,
          availableSeats,
          maxDetourMinutes
        });
        await newOffer.save();
        const populatedOffer = await this.CarpoolOfferModel.findById(newOffer._id)
          .populate('driver', 'firstname lastname avatar');
        return res.status(201).json(populatedOffer);
      } catch (err) {
        // Handle validation errors
        if (err.name === 'ValidationError') {
           const errors = {};
           Object.keys(err.errors).forEach((field) => errors[field] = err.errors[field].message);
           console.error('[VALIDATION ERROR] /events/:eventId/carpool-offers (post) ->', errors);
           return res.status(400).json({ message: 'Offer validation failed', errors });
        }
        console.error(`[ERROR] /events/:eventId/carpool-offers (post) -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description (NEW) Updates a carpool offer.
   * @route PUT /carpooling/:rideId
   * @access Private (Author only)
   */
  updateCarpoolOffer() {
    this.app.put('/carpooling/:rideId', authenticateToken, async (req, res) => {
      try {
        const { rideId } = req.params;
        const { userId } = req.user;
        
        // 1. Find the carpool offer
        const ride = await this.CarpoolOfferModel.findById(rideId);
        if (!ride) {
          return res.status(404).json({ message: 'Ride offer not found.' });
        }
        
        // 2. Check permissions: Only the driver (author) can update
        if (ride.driver.toString() !== userId) {
          return res.status(403).json({ message: 'Access denied: You are not the driver of this ride.' });
        }

        // 3. Update fields
        const { departureLocation, departureTime, price, availableSeats, maxDetourMinutes } = req.body;
        
        if (departureLocation) ride.departureLocation = departureLocation;
        if (departureTime) ride.departureTime = departureTime;
        if (price !== undefined) ride.price = price;
        if (availableSeats !== undefined) ride.availableSeats = availableSeats;
        if (maxDetourMinutes !== undefined) ride.maxDetourMinutes = maxDetourMinutes;

        await ride.save(); // Run validators on save
        
        // 4. Return populated updated ride
        const populatedOffer = await this.CarpoolOfferModel.findById(ride._id)
          .populate('driver', 'firstname lastname avatar');
        return res.status(200).json(populatedOffer);
        
      } catch (err) {
        if (err.name === 'ValidationError') {
           const errors = {};
           Object.keys(err.errors).forEach((field) => errors[field] = err.errors[field].message);
           return res.status(400).json({ message: 'Ride update validation failed', errors });
        }
        console.error(`[ERROR] PUT /carpooling/:rideId -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }
  
  /**
   * @description (NEW) Deletes a carpool offer.
   * @route DELETE /carpooling/:rideId
   * @access Private (Author or Organizer)
   */
  deleteCarpoolOffer() {
    this.app.delete('/carpooling/:rideId', authenticateToken, async (req, res) => {
      try {
        const { rideId } = req.params;
        const { userId } = req.user;

        // 1. Find the ride and its event
        const ride = await this.CarpoolOfferModel.findById(rideId)
          .populate({
            path: 'event',
            select: 'organizers'
          });

        if (!ride || !ride.event) {
          return res.status(404).json({ message: 'Ride offer or associated event not found.' });
        }

        // 2. Check permissions: Author OR Event Organizer
        const isAuthor = ride.driver.toString() === userId;
        const isOrganizer = ride.event.organizers.includes(userId);
        
        if (!isAuthor && !isOrganizer) {
          return res.status(403).json({ message: 'Access denied: Only the driver or an event organizer can delete this offer.' });
        }

        // 3. Delete the ride
        await this.CarpoolOfferModel.findByIdAndDelete(rideId);
        
        return res.status(200).json({ message: 'Carpool offer deleted successfully.' });

      } catch (err) {
        console.error(`[ERROR] DELETE /carpooling/:rideId -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  // --- POLLS ---

  /**
   * @description (NEW) Retrieves all polls for a specific event.
   * @route GET /events/:eventId/polls
   * @access Private (requires authentication, member access for private events)
   */
  getPolls() {
    this.app.get('/events/:eventId/polls', authenticateToken, async (req, res) => {
      try {
        const { eventId } = req.params;
        const { userId } = req.user;

        // 1. Find event and check permissions
        // We only select the fields needed for auth to keep it lightweight
        const event = await this.EventModel.findById(eventId)
          .select('isPrivate organizers participants');
          
        if (!event) {
          return res.status(404).json({ message: 'Event not found' });
        }

        const isOrganizer = event.organizers.includes(userId);
        const isParticipant = event.participants.includes(userId);
        if (event.isPrivate && !isOrganizer && !isParticipant) {
          return res.status(403).json({ message: 'Access denied to this event\'s polls.' });
        }

        // 2. Find all polls linked to this event
        const polls = await this.PollModel.find({ event: eventId });
        
        return res.status(200).json(polls);

      } catch (err) {
        console.error(`[ERROR] GET /events/:eventId/polls -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description (NEW) Creates a new poll for a specific event.
   * @route POST /events/:eventId/polls
   * @access Private (Organizer only)
   */
  createPoll() {
    this.app.post('/events/:eventId/polls', authenticateToken, async (req, res) => {
      try {
        const { eventId } = req.params;
        const { userId } = req.user;
        const { title, questions } = req.body; // Get poll data from body

        // 1. Find event and check permissions
        const event = await this.EventModel.findById(eventId)
          .select('organizers'); // We only need organizers for this check
          
        if (!event) {
          return res.status(404).json({ message: 'Event not found' });
        }

        // 2. Security Check: Only organizers can create polls
        const isOrganizer = event.organizers.includes(userId);
        if (!isOrganizer) {
          return res.status(403).json({ message: 'Access denied: Only organizers can create polls.' });
        }

        // 3. Validation (simple)
        if (!title || !questions || !Array.isArray(questions) || questions.length === 0) {
          return res.status(400).json({ message: 'Poll must have a title and at least one question.' });
        }
        
        // 4. Create the new poll
        const newPoll = new this.PollModel({
          event: eventId,
          creator: userId,
          title: title,
          questions: questions // Assuming 'questions' in the body matches the schema
        });
        
        await newPoll.save(); // Save to database
        
        return res.status(201).json(newPoll);

      } catch (err) {
        // Handle Mongoose validation errors (if body doesn't match schema)
        if (err.name === 'ValidationError') {
           const errors = {};
           Object.keys(err.errors).forEach((field) => errors[field] = err.errors[field].message);
           console.error('[VALIDATION ERROR] POST /events/:eventId/polls ->', errors);
           return res.status(400).json({ message: 'Poll validation failed', errors });
        }
        console.error(`[ERROR] POST /events/:eventId/polls -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * Initializes all routes defined in this controller.
   */
  /**
   * Initializes all routes defined in this controller.
   */
  run() {
    // Event routes
    this.create(); // POST /events
    this.createFromGroup(); // POST /groups/:groupId/events
    this.getAllPublicEvents(); // GET /events
    this.getById(); // GET /events/:id
    this.joinEvent(); // POST /events/:id/join
    this.updateById(); // PUT /events/:id
    this.deleteById(); // DELETE /events/:id
    
    // Discussion routes
    this.getMessages(); // GET /events/:id/messages
    this.postMessage(); // POST /events/:id/messages

    // Shopping List routes
    this.getShoppingList(); // GET /events/:eventId/shopping-list
    this.addItemToShoppingList(); // POST /events/:eventId/shopping-list
    this.updateShoppingListItem(); // PUT /shopping-list/:itemId
    this.deleteShoppingListItem(); // DELETE /shopping-list/:itemId

    // Carpooling routes
    this.getCarpoolOffers();       // GET /events/:eventId/carpool-offers
    this.createCarpoolOffer();     // POST /events/:eventId/carpool-offers
    this.updateCarpoolOffer();     // PUT /carpooling/:rideId
    this.deleteCarpoolOffer();     // DELETE /carpooling/:rideId

    // Poll routes
    this.getPolls();  // GET /events/:eventId/polls
    this.createPoll(); // POST /events/:eventId/polls
  }
};

export default Events;