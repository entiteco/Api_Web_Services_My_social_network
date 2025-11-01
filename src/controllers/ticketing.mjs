// src/controllers/ticketing.mjs

import TicketTypeModel from '../models/ticketType.mjs'; // Schema for types of tickets
import PurchasedTicketModel from '../models/purchasedTicket.mjs'; // Schema for tickets bought by users
import EventModel from '../models/event.mjs'; // Schema for events (to check permissions and public status)
import authenticateToken from '../middleware/auth.mjs'; // JWT authentication middleware
import mongoose from 'mongoose'; // Needed for database transactions

// Define the Ticketing controller class
const Ticketing = class Ticketing {
  constructor(app, connect) {
    this.app = app; // Express app instance
    this.connect = connect;
    // Get Mongoose models from the connection
    this.TicketTypeModel = connect.model('TicketType', TicketTypeModel);
    this.PurchasedTicketModel = connect.model('PurchasedTicket', PurchasedTicketModel);
    this.EventModel = connect.model('Event', EventModel);

    this.run(); // Initialize routes when the class is instantiated
  }

  /**
   * @description Creates a new type of ticket for a specific event.
   * @route POST /events/:eventId/ticket-types
   * @access Private (organizer only)
   */
  createTicketType() {
    // CORRIGÉ: /events/ (pluriel)
    this.app.post('/events/:eventId/ticket-types', authenticateToken, async (req, res) => {
      try {
        const { eventId } = req.params; 
        const { userId } = req.user; 
        const { name, price, quantity } = req.body; 

        // 1. Verify the event exists and the user is an organizer
        const event = await this.EventModel.findById(eventId).select('organizers');
        if (!event) return res.status(404).json({ message: 'Event not found' });
        
        if (!event.organizers.includes(userId)) {
          return res.status(403).json({ message: 'Only organizers can create ticket types.' });
        }

        // 2. Create the new ticket type
        const ticketType = new this.TicketTypeModel({
          event: eventId,
          name,
          price,
          quantity
        });

        // 3. Save the ticket type
        await ticketType.save();
        return res.status(201).json(ticketType);

      } catch (err) {
        if (err.name === 'ValidationError') {
           const errors = {};
           Object.keys(err.errors).forEach((field) => errors[field] = err.errors[field].message);
           console.error('[VALIDATION ERROR] event/createTicketType ->', errors);
           return res.status(400).json({ message: 'Ticket type validation failed', errors });
        }
        console.error(`[ERROR] event/createTicketType -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description Retrieves the available ticket types for a specific public event.
   * @route GET /events/:eventId/ticket-types
   * @access Public (for public events only)
   */
  getTicketTypesByEvent() {
    // CORRIGÉ: /events/ (pluriel)
    this.app.get('/events/:eventId/ticket-types', async (req, res) => {
      try {
        const { eventId } = req.params; 

        // 1. Verify the event exists
        const event = await this.EventModel.findById(eventId).select('isPrivate');
        if (!event) return res.status(404).json({ message: 'Event not found' });

        // 2. Only allow viewing ticket types for public events
        if (event.isPrivate) {
          // Note: Le README dit "public event", mais votre route précédente GET /events/.../ticket-types
          // avait une authentification. C'est à vous de décider si cette route doit être 
          // publique (comme ici) ou privée (en ajoutant authenticateToken et en vérifiant les participants)
          return res.status(403).json({ message: 'Ticketing is only available for public events.' });
        }

        // 3. Find all ticket types associated with this event
        const ticketTypes = await this.TicketTypeModel.find({ event: eventId });
        return res.status(200).json(ticketTypes);

      } catch (err) {
        console.error(`[ERROR] event/getTicketTypes -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description (NEW) Updates a ticket type (e.g., change name, price, quantity).
   * @route PUT /ticket-types/:typeId
   * @access Private (organizer only)
   */
  updateTicketType() {
    this.app.put('/ticket-types/:typeId', authenticateToken, async (req, res) => {
      try {
        const { typeId } = req.params;
        const { userId } = req.user;
        const { name, price, quantity } = req.body;

        // 1. Find the ticket type and populate its event
        const ticketType = await this.TicketTypeModel.findById(typeId).populate({
          path: 'event',
          select: 'organizers'
        });

        if (!ticketType || !ticketType.event) {
          return res.status(404).json({ message: 'Ticket type or associated event not found.' });
        }

        // 2. Check permissions (must be event organizer)
        if (!ticketType.event.organizers.includes(userId)) {
          return res.status(403).json({ message: 'Access denied. Only the event organizer can update ticket types.' });
        }
        
        // 3. Update the fields
        if (name) ticketType.name = name;
        if (price !== undefined) ticketType.price = price;
        if (quantity !== undefined) ticketType.quantity = quantity;

        await ticketType.save(); // .save() will run validators
        
        return res.status(200).json(ticketType);

      } catch (err) {
        if (err.name === 'ValidationError') {
           const errors = {};
           Object.keys(err.errors).forEach((field) => errors[field] = err.errors[field].message);
           return res.status(400).json({ message: 'Ticket type update validation failed', errors });
        }
        console.error(`[ERROR] PUT /ticket-types/:typeId -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description (NEW) Deletes a ticket type.
   * @route DELETE /ticket-types/:typeId
   * @access Private (organizer only)
   */
  deleteTicketType() {
    this.app.delete('/ticket-types/:typeId', authenticateToken, async (req, res) => {
      try {
        const { typeId } = req.params;
        const { userId } = req.user;

        // 1. Find the ticket type and its event
        const ticketType = await this.TicketTypeModel.findById(typeId).populate({
          path: 'event',
          select: 'organizers'
        });

        if (!ticketType || !ticketType.event) {
          return res.status(404).json({ message: 'Ticket type or associated event not found.' });
        }

        // 2. Check permissions
        if (!ticketType.event.organizers.includes(userId)) {
          return res.status(403).json({ message: 'Access denied. Only the event organizer can delete ticket types.' });
        }

        // 3. Check if tickets have been sold
        if (ticketType.soldCount > 0) {
          return res.status(400).json({ message: 'Cannot delete a ticket type that has already sold tickets.' });
        }

        // 4. Delete the ticket type
        await this.TicketTypeModel.findByIdAndDelete(typeId);

        return res.status(200).json({ message: 'Ticket type deleted successfully.' });

      } catch (err) {
        console.error(`[ERROR] DELETE /ticket-types/:typeId -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description Purchases a ticket for a public event.
   * @route POST /events/:eventId/purchase
   * @access Public (for public events only)
   */
  purchaseTicket() {
    // CORRIGÉ: /events/ (pluriel) et /purchase
    this.app.post('/events/:eventId/purchase', async (req, res) => {
      const session = await this.connect.startSession();
      session.startTransaction(); 
      try {
        const { eventId } = req.params; 
        const { ticketTypeId, buyerFirstName, buyerLastName, buyerAddress, buyerEmail } = req.body;

        // 1. Verify the event exists and is public
        const event = await this.EventModel.findById(eventId).session(session);
        if (!event) throw new Error('Event not found');
        if (event.isPrivate) throw new Error('Ticketing is only available for public events.');

        // 2. Verify the ticket type exists, belongs to this event, and is available
        const ticketType = await this.TicketTypeModel.findById(ticketTypeId).session(session);
        if (!ticketType || !ticketType.event.equals(eventId)) throw new Error('Ticket type not found or invalid for this event.');

        // 3. Check availability
        if (ticketType.soldCount >= ticketType.quantity) throw new Error('This ticket type is sold out.');

        // 4. Create the purchased ticket
        const purchasedTicket = new this.PurchasedTicketModel({
          event: eventId,
          ticketType: ticketTypeId,
          buyerFirstName,
          buyerLastName,
          buyerAddress,
          buyerEmail
        });
        await purchasedTicket.save({ session }); 

        // 5. Increment the sold count
        // Utilisation de findByIdAndUpdate pour une mise à jour atomique
        const updatedTicketType = await this.TicketTypeModel.findByIdAndUpdate(
          ticketTypeId,
          { $inc: { soldCount: 1 } },
          { session }
        );

        // Double-check (paranoïa) au cas où deux transactions passeraient en même temps
        if (updatedTicketType.soldCount >= updatedTicketType.quantity) {
             throw new Error('This ticket type is sold out.');
        }

        await session.commitTransaction();
        session.endSession(); 

        return res.status(201).json(purchasedTicket);

      } catch (err) {
        await session.abortTransaction();
        session.endSession(); 

        if (err.code === 11000) { 
          return res.status(409).json({ message: 'This email address has already purchased a ticket for this event.' });
        }
        if (err.name === 'ValidationError' || err.message.includes('not found') || err.message.includes('sold out') || err.message.includes('public events')) {
           console.error(`[VALIDATION/BUSINESS LOGIC ERROR] event/purchaseTicket -> ${err.message}`);
           return res.status(400).json({ message: err.message || 'Ticket purchase validation failed' });
        }
        console.error(`[ERROR] event/purchaseTicket -> ${err}`);
        return res.status(500).json({ message: 'Server error during ticket purchase' });
      }
    });
  }

  /**
   * @description (NEW) Gets all attendees (purchased tickets) for an event.
   * @route GET /events/:eventId/attendees
   * @access Private (organizer only)
   */
  getAttendees() {
    this.app.get('/events/:eventId/attendees', authenticateToken, async (req, res) => {
      try {
        const { eventId } = req.params;
        const { userId } = req.user;

        // 1. Verify event and permissions
        const event = await this.EventModel.findById(eventId).select('organizers');
        if (!event) {
          return res.status(404).json({ message: 'Event not found' });
        }

        if (!event.organizers.includes(userId)) {
          return res.status(403).json({ message: 'Access denied. Only organizers can view attendees.' });
        }

        // 2. Find all purchased tickets
        const attendees = await this.PurchasedTicketModel.find({ event: eventId })
          .populate('ticketType', 'name price') // Montre le type de billet
          .select('-buyerEmail -buyerAddress'); // Cache les infos sensibles par défaut

        return res.status(200).json(attendees);

      } catch (err) {
        console.error(`[ERROR] GET /events/:eventId/attendees -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }


  /**
   * Initializes all routes defined in this controller.
   */
  run() {
    // Routes du README
    this.getTicketTypesByEvent(); // GET /events/:eventId/ticket-types
    this.createTicketType();      // POST /events/:eventId/ticket-types
    this.updateTicketType();      // PUT /ticket-types/:typeId
    this.deleteTicketType();      // DELETE /ticket-types/:typeId
    this.purchaseTicket();        // POST /events/:eventId/purchase
    this.getAttendees();          // GET /events/:eventId/attendees
  }
};

// Export the Ticketing class
export default Ticketing;