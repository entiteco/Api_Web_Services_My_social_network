// src/controllers/polls.mjs

import PollModel from '../models/poll.mjs'; // Poll schema
import PollResponseModel from '../models/pollResponse.mjs'; // Poll response schema
import EventModel from '../models/event.mjs'; // Event schema (for permission checks)
import authenticateToken from '../middleware/auth.mjs'; // JWT authentication middleware

// Define the Polls controller class
const Polls = class Polls {
  constructor(app, connect) {
    this.app = app; // Express app instance
    // Get Mongoose models from the connection
    this.PollModel = connect.model('Poll', PollModel);
    this.PollResponseModel = connect.model('PollResponse', PollResponseModel);
    this.EventModel = connect.model('Event', EventModel);

    this.run(); // Initialize routes when the class is instantiated
  }

  /**
   * @description Creates a new poll associated with a specific event.
   * @route POST /events/:eventId/polls
   * @access Private (organizer only)
   */
  createPoll() {
    // Standardized to plural: /events/
    this.app.post('/events/:eventId/polls', authenticateToken, async (req, res) => {
      try {
        const { eventId } = req.params; 
        const { userId } = req.user; 
        const { title, questions } = req.body; 

        // 1. Verify the event exists and the user is an organizer
        const event = await this.EventModel.findById(eventId).select('organizers');
        if (!event) return res.status(404).json({ message: 'Event not found' });
        
        if (!event.organizers.includes(userId)) {
          return res.status(403).json({ message: 'Only organizers can create polls for this event.' });
        }

        // 2. Create the new poll document
        const poll = new this.PollModel({
          event: eventId, 
          creator: userId, 
          title: title, 
          questions: questions 
        });

        // 3. Save the poll
        await poll.save();
        return res.status(201).json(poll);

      } catch (err) {
        if (err.name === 'ValidationError') {
           const errors = {};
           Object.keys(err.errors).forEach((field) => {
             errors[field] = err.errors[field].message;
           });
           console.error('[VALIDATION ERROR] event/createPoll ->', errors);
           return res.status(400).json({ message: 'Poll validation failed', errors });
        }
        console.error(`[ERROR] event/createPoll -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description Retrieves all polls associated with a specific event.
   * @route GET /events/:eventId/polls
   * @access Private (requires authentication, member access for private events)
   */
  getPollsByEvent() {
    // Standardized to plural: /events/
    this.app.get('/events/:eventId/polls', authenticateToken, async (req, res) => {
      try {
        const { eventId } = req.params; 
        const { userId } = req.user; 

        // 1. Verify the event exists and the user has permission
        const event = await this.EventModel.findById(eventId).select('isPrivate organizers participants');
        if (!event) return res.status(404).json({ message: 'Event not found' });
        
        const isOrganizer = event.organizers.includes(userId);
        const isParticipant = event.participants.includes(userId);
        if (event.isPrivate && !isOrganizer && !isParticipant) {
          return res.status(403).json({ message: 'Access denied to this event\'s polls.' });
        }

        // 2. Find all polls linked to this event
        const polls = await this.PollModel.find({ event: eventId })
          .populate('creator', 'firstname lastname'); 

        // 3. Find if the current user has submitted responses
        const pollIds = polls.map(p => p._id); 
        const userResponses = await this.PollResponseModel.find({ poll: { $in: pollIds }, user: userId });

        // 4. Augment the poll data
        const pollsWithResponses = polls.map(poll => {
            const response = userResponses.find(r => r.poll.equals(poll._id));
            return {
                ...poll.toJSON(), 
                userResponse: response ? response.answers : null 
            };
        });

        return res.status(200).json(pollsWithResponses);

      } catch (err) {
        console.error(`[ERROR] event/getPolls -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description (NEW) Gets a specific poll by its ID, with its questions.
   * @route GET /polls/:pollId
   * @access Private (Participant or Organizer)
   */
  getPollById() {
    this.app.get('/polls/:pollId', authenticateToken, async (req, res) => {
      try {
        const { pollId } = req.params;
        const { userId } = req.user;

        // 1. Find the poll and populate the event it belongs to
        const poll = await this.PollModel.findById(pollId).populate({
          path: 'event',
          select: 'isPrivate organizers participants'
        });

        if (!poll) {
          return res.status(404).json({ message: 'Poll not found.' });
        }

        // 2. Check permissions (must be participant of the event)
        const event = poll.event;
        const isOrganizer = event.organizers.includes(userId);
        const isParticipant = event.participants.includes(userId);
        
        if (event.isPrivate && !isOrganizer && !isParticipant) {
          return res.status(403).json({ message: 'Access denied to this poll.' });
        }
        
        // 3. Convert to JSON and remove event data
        const pollResponse = poll.toJSON();
        delete pollResponse.event; // User doesn't need this part

        return res.status(200).json(pollResponse);
      
      } catch (err) {
        console.error(`[ERROR] GET /polls/:pollId -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description (NEW) Deletes a poll.
   * @route DELETE /polls/:pollId
   * @access Private (Organizer only)
   */
  deletePoll() {
    this.app.delete('/polls/:pollId', authenticateToken, async (req, res) => {
      try {
        const { pollId } = req.params;
        const { userId } = req.user;

        // 1. Find the poll and its event
        const poll = await this.PollModel.findById(pollId).populate({
          path: 'event',
          select: 'organizers'
        });

        if (!poll) {
          return res.status(404).json({ message: 'Poll not found.' });
        }

        // 2. Check permissions (Only organizer of the event)
        // Or, you could allow the 'creator' of the poll: (poll.creator.toString() === userId)
        const isOrganizer = poll.event.organizers.includes(userId);
        if (!isOrganizer) {
          return res.status(403).json({ message: 'Access denied. Only the event organizer can delete this poll.' });
        }

        // 3. Delete the poll
        await this.PollModel.findByIdAndDelete(pollId);
        
        // 4. Also delete all responses to this poll
        await this.PollResponseModel.deleteMany({ poll: pollId });

        return res.status(200).json({ message: 'Poll and all associated responses deleted successfully.' });

      } catch (err) {
        console.error(`[ERROR] DELETE /polls/:pollId -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }


  /**
   * @description Submits or updates a user's response to a specific poll.
   * @route POST /polls/:pollId/vote
   * @access Private (organizer or participant)
   */
  submitPollResponse() {
    // Standardized to /polls/ (plural) and /vote
    this.app.post('/polls/:pollId/vote', authenticateToken, async (req, res) => {
      try {
        const { pollId } = req.params; 
        const { userId } = req.user; 
        const answers = req.body.answers; // Expects: [{ questionId, chosenChoice }]

        // Basic validation
        if (!Array.isArray(answers) || answers.length === 0) {
            return res.status(400).json({ message: 'Invalid format for answers. Expecting a non-empty array.' });
        }

        // 1. Find the poll and populate its associated event
        const poll = await this.PollModel.findById(pollId).populate('event');
        if (!poll || !poll.event) return res.status(404).json({ message: 'Poll or associated event not found.' });

        const event = poll.event; 

        // 2. Verify the user is a participant or organizer
        const isOrganizer = event.organizers.includes(userId);
        const isParticipant = event.participants.includes(userId);
        if (!isOrganizer && !isParticipant) {
          return res.status(403).json({ message: 'Only participants or organizers can respond to this poll.' });
        }

        // 3. Validate the submitted answers
        const validationErrors = [];
        answers.forEach(answer => {
            const question = poll.questions.find(q => q._id.toString() === answer.questionId);
            if (!question) {
                validationErrors.push(`Question ID ${answer.questionId} not found in this poll.`);
            } else if (!question.choices.includes(answer.chosenChoice)) { // 'options' est devenu 'choices'
                validationErrors.push(`Choice "${answer.chosenChoice}" is not valid for question "${question.text}".`);
            }
        });

        if (validationErrors.length > 0) {
            return res.status(400).json({ message: 'Invalid answers provided.', errors: validationErrors });
        }

        // 4. Use findOneAndUpdate with upsert:true to create or update the response
        const response = await this.PollResponseModel.findOneAndUpdate(
          { poll: pollId, user: userId }, 
          { answers: answers },            
          { upsert: true, new: true, runValidators: true } 
        );

        return res.status(201).json(response);

      } catch (err) {
         if (err.name === 'ValidationError') {
             const errors = {};
             Object.keys(err.errors).forEach((field) => {
               errors[field] = err.errors[field].message;
             });
             console.error('[VALIDATION ERROR] poll/submitResponse ->', errors);
             return res.status(400).json({ message: 'Response validation failed', errors });
         }
        console.error(`[ERROR] poll/submitResponse -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * Initializes all routes defined in this controller.
   * This method is called by the constructor.
   */
  run() {
    this.createPoll();        // POST /events/:eventId/polls
    this.getPollsByEvent();   // GET /events/:eventId/polls
    this.getPollById();       // GET /polls/:pollId
    this.deletePoll();        // DELETE /polls/:pollId
    this.submitPollResponse(); // POST /polls/:pollId/vote
  }
};

// Export the Polls class to be used in routes.mjs and server.mjs
export default Polls;