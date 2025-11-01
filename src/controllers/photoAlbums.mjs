// src/controllers/photoAlbums.mjs

// Import necessary models and middleware
import PhotoAlbumModel from '../models/photoAlbum.mjs'; // Schema for photo albums
import PhotoModel from '../models/photo.mjs'; // Schema for individual photos
import EventModel from '../models/event.mjs'; // Schema for events (to check participant status)
import authenticateToken from '../middleware/auth.mjs'; // JWT authentication middleware

// Define the PhotoAlbums controller class
const PhotoAlbums = class PhotoAlbums {
  constructor(app, connect) {
    this.app = app; // Express app instance
    // Get Mongoose models from the connection
    this.PhotoAlbumModel = connect.model('PhotoAlbum', PhotoAlbumModel);
    this.PhotoModel = connect.model('Photo', PhotoModel);
    this.EventModel = connect.model('Event', EventModel); // Load EventModel for permission checks

    this.run(); // Initialize routes when the class is instantiated
  }

  /**
   * @description Automatically creates a default photo album when an event is created.
   * This method is called internally by the Events controller, not a direct API route.
   */
  async createAlbumForEvent(eventId) {
    try {
      // Create a new photo album linked to the event ID
      const album = new this.PhotoAlbumModel({ 
        event: eventId,
        name: 'Event Photos', // Default name
        description: 'Default album for all event photos.' // Default description
      });
      await album.save(); // Save the album to the database
      console.log(`[INFO] Default photo album created for event ${eventId}`);
      return album._id; // Return the ID of the newly created album
    } catch (err) {
      // This error (E11000) should no longer happen since we removed the unique index.
      // However, it's good practice to keep it just in case.
      if (err.code === 11000) { 
        console.warn(`[WARN] Photo album already exists for event ${eventId}`);
        const existingAlbum = await this.PhotoAlbumModel.findOne({ event: eventId });
        return existingAlbum._id;
      }
      console.error(`[ERROR] Failed to create photo album for event ${eventId}: ${err}`);
      throw err;
    }
  }

  /**
   * @description Retrieves all photo albums for a specific event.
   * @route GET /events/:eventId/albums
   * @access Private (requires authentication, member access for private events)
   */
  getAlbumsByEventId() {
    this.app.get('/events/:eventId/albums', authenticateToken, async (req, res) => {
      try {
        const { eventId } = req.params;
        const { userId } = req.user;

        // 1. Verify event exists and user has access
        const event = await this.EventModel.findById(eventId);
        if (!event) return res.status(404).json({ message: 'Event not found' });

        const isOrganizer = event.organizers.includes(userId);
        const isParticipant = event.participants.includes(userId);
        if (event.isPrivate && !isOrganizer && !isParticipant) {
          return res.status(403).json({ message: 'Access denied to this event\'s albums.' });
        }

        // 2. Find all albums linked to this event
        const albums = await this.PhotoAlbumModel.find({ event: eventId })
          .sort({ createdAt: 'asc' }); // Show default album first

        return res.status(200).json(albums);
      } catch (err) {
        console.error(`[ERROR] GET /events/:eventId/albums -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description Creates a new, additional photo album for an event.
   * @route POST /events/:eventId/albums
   * @access Private (organizer or participant)
   */
  createAlbum() {
    this.app.post('/events/:eventId/albums', authenticateToken, async (req, res) => {
      try {
        const { eventId } = req.params;
        const { userId } = req.user;
        const { name, description } = req.body;

        if (!name) {
          return res.status(400).json({ message: 'Album name is required.' });
        }

        // 1. Verify event exists and user has access
        const event = await this.EventModel.findById(eventId);
        if (!event) return res.status(404).json({ message: 'Event not found' });

        const isOrganizer = event.organizers.includes(userId);
        const isParticipant = event.participants.includes(userId);
        if (!isOrganizer && !isParticipant) {
          return res.status(403).json({ message: 'Only participants or organizers can create albums.' });
        }

        // 2. Create the new album
        const newAlbum = new this.PhotoAlbumModel({
          event: eventId,
          name: name,
          description: description || ''
        });
        
        await newAlbum.save();

        return res.status(201).json(newAlbum); // Return the newly created album
      } catch (err) {
        if (err.name === 'ValidationError') {
           const errors = {};
           Object.keys(err.errors).forEach((field) => errors[field] = err.errors[field].message);
           console.error('[VALIDATION ERROR] POST /events/:eventId/albums ->', errors);
           return res.status(400).json({ message: 'Album validation failed', errors });
        }
        console.error(`[ERROR] POST /events/:eventId/albums -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description Gets details for a specific album AND all photos within it.
   * @route GET /albums/:albumId
   * @access Private (requires authentication, member access for private events)
   */
  getAlbumDetailsById() {
    this.app.get('/albums/:albumId', authenticateToken, async (req, res) => {
      try {
        const { albumId } = req.params; // Get albumId from URL
        const { userId } = req.user; // Get user ID from token

        // 1. Find the album and populate its event for permission checking
        const album = await this.PhotoAlbumModel.findById(albumId)
          .populate({
            path: 'event',
            select: 'isPrivate organizers participants' // Get event details needed for auth
          });

        if (!album) {
          return res.status(404).json({ message: 'Album not found' });
        }

        // 2. Check permissions based on the event
        const event = album.event;
        const isOrganizer = event.organizers.includes(userId);
        const isParticipant = event.participants.includes(userId);
        if (event.isPrivate && !isOrganizer && !isParticipant) {
          return res.status(403).json({ message: 'Access denied to this album.' });
        }

        // 3. Find all photos that belong to this album
        const photos = await this.PhotoModel.find({ album: albumId })
          .populate('uploader', 'firstname lastname avatar')
          .populate('comments.author', 'firstname lastname avatar')
          .sort({ createdAt: 'desc' }); // Show newest photos first

        // 4. Combine the album details and the photos for the response
        const albumResponse = album.toJSON(); 
        albumResponse.photos = photos; // Attach the array of photos

        delete albumResponse.event; // Remove event data, we only needed it for auth

        return res.status(200).json(albumResponse);

      } catch (err) {
        console.error(`[ERROR] GET /albums/:albumId -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description Adds a new photo to a SPECIFIC album.
   * @route POST /albums/:albumId/photos
   * @access Private (organizer or participant)
   */
  addPhotoToAlbum() {
    this.app.post('/albums/:albumId/photos', authenticateToken, async (req, res) => {
      try {
        const { albumId } = req.params; // Get albumId from URL
        const { userId } = req.user; // Get user ID from token
        const { url } = req.body; // Get the photo URL from the body

        if (!url) {
          return res.status(400).json({ message: 'Photo URL is required.' });
        }

        // 1. Find album and populate its event for permission checking
        const album = await this.PhotoAlbumModel.findById(albumId)
          .populate({
            path: 'event',
            select: 'isPrivate organizers participants'
          });

        if (!album) {
          return res.status(404).json({ message: 'Album not found.' });
        }

        // 2. Check permissions based on the event
        const event = album.event;
        const isOrganizer = event.organizers.includes(userId);
        const isParticipant = event.participants.includes(userId);
        if (event.isPrivate && !isOrganizer && !isParticipant) {
          return res.status(403).json({ message: 'Only participants or organizers can add photos to this album.' });
        }

        // 3. Create the new photo document
        const photo = new this.PhotoModel({
          album: albumId, // Link to the specific album
          uploader: userId, // Link to the user
          url: url // The image URL
        });

        await photo.save();

        // 4. Populate the uploader details for the response
        const populatedPhoto = await this.PhotoModel.findById(photo._id)
          .populate('uploader', 'firstname lastname avatar');

        return res.status(201).json(populatedPhoto);

      } catch (err) {
         if (err.name === 'ValidationError') {
           const errors = {};
           Object.keys(err.errors).forEach((field) => errors[field] = err.errors[field].message);
           console.error('[VALIDATION ERROR] POST /albums/:albumId/photos ->', errors);
           return res.status(400).json({ message: 'Photo validation failed', errors });
        }
        console.error(`[ERROR] POST /albums/:albumId/photos -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description (NEW) Deletes a photo.
   * @route DELETE /photos/:photoId
   * @access Private (Author or Event Organizer)
   */
  deletePhoto() {
    this.app.delete('/photos/:photoId', authenticateToken, async (req, res) => {
      try {
        const { photoId } = req.params;
        const { userId } = req.user;

        // 1. Find the photo and its related event
        const photo = await this.PhotoModel.findById(photoId).populate({
          path: 'album',
          populate: { path: 'event', select: 'organizers' }
        });

        if (!photo || !photo.album || !photo.album.event) {
          return res.status(404).json({ message: 'Photo not found.' });
        }

        // 2. Check permissions
        const isAuthor = photo.uploader.toString() === userId;
        const isOrganizer = photo.album.event.organizers.includes(userId);

        if (!isAuthor && !isOrganizer) {
          return res.status(403).json({ message: 'Access denied. Only the uploader or an event organizer can delete this photo.' });
        }

        // 3. Delete the photo
        await this.PhotoModel.findByIdAndDelete(photoId);

        // Note: A more robust implementation would also delete the file from cloud storage (e.g., S3)
        // Note: This also orphans any comments on the photo.
        
        return res.status(200).json({ message: 'Photo deleted successfully.' });

      } catch (err) {
        console.error(`[ERROR] DELETE /photos/:photoId -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }


  /**
   * @description Adds a comment to a specific photo.
   * @route POST /photos/:photoId/comments
   * @access Private (organizer or participant of the event)
   */
  addCommentToPhoto() {
    this.app.post('/photos/:photoId/comments', authenticateToken, async (req, res) => {
      try {
        const { photoId } = req.params; 
        const { userId } = req.user; 
        const { text } = req.body; 

        if (!text) {
          return res.status(400).json({ message: 'Comment text is required.' });
        }

        // 1. Find the photo and populate its album and the album's event
        const photo = await this.PhotoModel.findById(photoId).populate({
          path: 'album', 
          populate: { path: 'event', select: 'isPrivate organizers participants' } 
        });

        if (!photo || !photo.album || !photo.album.event) {
          return res.status(404).json({ message: 'Photo or associated event not found.' });
        }

        const event = photo.album.event; 

        // 2. Verify if the user is a participant or organizer of the event
        const isOrganizer = event.organizers.includes(userId);
        const isParticipant = event.participants.includes(userId);
        if (event.isPrivate && !isOrganizer && !isParticipant) {
          return res.status(403).json({ message: 'Only participants or organizers can comment.' });
        }

        // 3. Add the new comment
        const updatedPhoto = await this.PhotoModel.findByIdAndUpdate(
          photoId,
          { $push: { comments: { author: userId, text: text } } }, 
          { new: true } 
        ).populate('comments.author', 'firstname lastname avatar'); 

        // 4. Extract only the newly added comment for the response
        const newComment = updatedPhoto.comments[updatedPhoto.comments.length - 1];

        return res.status(201).json(newComment); 
      } catch (err) {
         if (err.name === 'ValidationError') {
           const errors = {};
           Object.keys(err.errors).forEach((field) => errors[field] = err.errors[field].message);
           console.error('[VALIDATION ERROR] photo/addComment ->', errors);
           return res.status(400).json({ message: 'Comment validation failed', errors });
        }
        console.error(`[ERROR] photo/addComment -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description (NEW) Gets all comments for a specific photo.
   * @route GET /photos/:photoId/comments
   * @access Private (organizer or participant of the event)
   */
  getComments() {
    this.app.get('/photos/:photoId/comments', authenticateToken, async (req, res) => {
      try {
        const { photoId } = req.params;
        const { userId } = req.user;

        // 1. Find photo and check permissions
        const photo = await this.PhotoModel.findById(photoId)
          .populate({
            path: 'album',
            populate: { path: 'event', select: 'isPrivate organizers participants' }
          })
          .populate('comments.author', 'firstname lastname avatar'); // Populate all comment authors

        if (!photo || !photo.album || !photo.album.event) {
          return res.status(404).json({ message: 'Photo or associated event not found.' });
        }

        // 2. Check permissions
        const event = photo.album.event;
        const isOrganizer = event.organizers.includes(userId);
        const isParticipant = event.participants.includes(userId);
        if (event.isPrivate && !isOrganizer && !isParticipant) {
          return res.status(403).json({ message: 'Access denied to this photo\'s comments.' });
        }

        // 3. Return the already-populated comments array
        return res.status(200).json(photo.comments);

      } catch (err) {
        console.error(`[ERROR] GET /photos/:photoId/comments -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }


  /**
   * Initializes all routes defined in this controller.
   * This method is called by the constructor.
   */
  run() {
    // --- Album Routes ---
    this.getAlbumsByEventId(); // GET /events/:eventId/albums
    this.createAlbum();        // POST /events/:eventId/albums
    this.getAlbumDetailsById(); // GET /albums/:albumId
    
    // --- Photo Routes ---
    this.addPhotoToAlbum();      // POST /albums/:albumId/photos
    this.deletePhoto();        // DELETE /photos/:photoId
    
    // --- Comment Routes ---
    this.addCommentToPhoto();    // POST /photos/:photoId/comments
    this.getComments();          // GET /photos/:photoId/comments
  }
};

// Export the PhotoAlbums class
export default PhotoAlbums;