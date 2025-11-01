// src/controllers/users.mjs

// Import necessary libraries and models
import bcrypt from 'bcrypt'; // For password comparison
import jwt from 'jsonwebtoken'; // For creating JWTs
import UserModel from '../models/user.mjs'; // User schema/model
import authenticateToken from '../middleware/auth.mjs'; // JWT authentication middleware

// Define the Users controller class
const Users = class Users {
  constructor(app, connect) {
    this.app = app; // Express app instance
    // Get the Mongoose model named 'User' using the provided connection and schema
    this.UserModel = connect.model('User', UserModel);

    this.run(); // Initialize routes when the class is instantiated
  }

  /**
   * @description Creates a new user (Registration).
   * @route POST /users/register
   * @access Public
   */
  create() {
    // Define the POST route at '/users/register'
    this.app.post('/users/register', async (req, res) => {
      try {
        // Create a new Mongoose document instance from the request body
        const userModel = new this.UserModel(req.body);
        // Save the user document (triggers pre-save hook for password)
        const user = await userModel.save();
        // Return the newly created user (password removed by toJSON)
        return res.status(201).json(user);
      } catch (err) {
        // Handle Mongoose validation errors
        if (err.name === 'ValidationError') {
          const errors = {};
          Object.keys(err.errors).forEach((field) => {
            errors[field] = err.errors[field].message;
          });
          console.error('[VALIDATION ERROR] /users/register ->', errors);
          return res.status(400).json({
            message: 'Data validation failed',
            errors
          });
        }
        // Handle duplicate key error (email)
        if (err.code === 11000) {
          return res.status(409).json({ message: 'Email already exists.' }); // 409 Conflict
        }
        // Handle other errors
        console.error(`[ERROR] /users/register -> ${err}`);
        return res.status(500).json({
          message: 'An unexpected error occurred'
        });
      }
    });
  }

  /**
   * @description Authenticates a user (Login).
   * @route POST /users/login
   * @access Public
   */
  login() {
    // Define the POST route at '/users/login'
    this.app.post('/users/login', async (req, res) => {
      try {
        const { email, password } = req.body;

        // 1. Find the user by email
        const user = await this.UserModel.findOne({ email });
        if (!user) {
          return res.status(401).json({ message: 'Authentication failed' });
        }

        // 2. Compare hashed password
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
          return res.status(401).json({ message: 'Authentication failed' });
        }

        // 3. Create JWT payload
        const payload = { userId: user.id, email: user.email };
        const secretKey = process.env.JWT_SECRET;
        const token = jwt.sign(payload, secretKey, { expiresIn: '1h' });

        // 4. Send the JWT
        return res.status(200).json({
          message: 'Logged in successfully!',
          token
        });
      } catch (err) {
        console.error(`[ERROR] /users/login -> ${err}`);
        return res.status(500).json({ message: 'Server error' });
      }
    });
  }

  /**
   * @description Retrieves the profile of the currently authenticated user.
   * @route GET /users/me
   * @access Private (requires authentication)
   */
  getMyProfile() {
    // Define the GET route at '/users/me', protected by authenticateToken
    this.app.get('/users/me', authenticateToken, async (req, res) => {
      try {
        // The userId is extracted from the JWT by the authenticateToken middleware
        // and attached to req.user.userId
        const user = await this.UserModel.findById(req.user.userId);
        
        if (!user) {
          return res.status(404).json({ message: 'User not found' });
        }
        // Return the authenticated user's profile
        return res.status(200).json(user);
      } catch (err) {
        console.error(`[ERROR] /users/me -> ${err}`);
        return res.status(500).json({ message: 'Internal Server Error' });
      }
    });
  }

  /**
   * @description Updates the profile of the currently authenticated user.
   * @route PUT /users/me
   * @access Private (requires authentication)
   */
  updateMyProfile() {
    // Define the PUT route at '/users/me', protected by authentication
    this.app.put('/users/me', authenticateToken, async (req, res) => {
      try {
        // Security: Prevent updating email or password via this route
        delete req.body.email;
        delete req.body.password;

        // Get the user ID from the token
        const userId = req.user.userId;

        const user = await this.UserModel.findByIdAndUpdate(
          userId,
          req.body,
          { new: true, runValidators: true } // Return the updated doc, run validators
        );

        if (!user) {
          return res.status(404).json({ message: 'User not found' });
        }
        return res.status(200).json(user);
      } catch (err) {
        console.error(`[ERROR] /users/me (update) -> ${err}`);
        if (err.name === 'ValidationError') {
           const errors = {};
           Object.keys(err.errors).forEach((field) => errors[field] = err.errors[field].message);
           return res.status(400).json({ message: 'Update validation failed', errors });
        }
        return res.status(400).json({
          message: 'Bad Request: Could not update user'
        });
      }
    });
  }

  // --- Other User Routes (for admin or general browsing) ---

  /**
   * @description Retrieves a list of all users.
   * @route GET /users
   * @access Private (requires authentication)
   */
  showAll() {
    this.app.get('/users', authenticateToken, async (req, res) => {
      try {
        const users = await this.UserModel.find({});
        return res.status(200).json(users);
      } catch (err) {
        console.error(`[ERROR] /users -> ${err}`);
        return res.status(500).json({
          code: 500,
          message: 'Internal Server Error'
        });
      }
    });
  }

  /**
   * @description Retrieves a single user by their ID.
   * @route GET /users/:id
   * @access Private (requires authentication)
   */
  showById() {
    // Standardized route prefix to '/users/'
    this.app.get('/users/:id', authenticateToken, async (req, res) => {
      try {
        const user = await this.UserModel.findById(req.params.id);
        if (!user) {
          return res.status(404).json({ message: 'User not found' });
        }
        return res.status(200).json(user);
      } catch (err) {
        console.error(`[ERROR] /users/:id -> ${err}`);
        return res.status(500).json({ message: 'Internal Server Error' });
      }
    });
  }

  /**
   * @description Updates a specific user by ID (Admin-only, ideally).
   * @route PUT /users/:id
   * @access Private (requires authentication)
   * @note You should add authorization logic here to check if req.user is an admin
   */
  updateById() {
    // Standardized route prefix to '/users/'
    this.app.put('/users/:id', authenticateToken, async (req, res) => {
      // TODO: Add Admin authorization check here
      try {
        delete req.body.email;
        delete req.body.password;

        const user = await this.UserModel.findByIdAndUpdate(
          req.params.id,
          req.body,
          { new: true, runValidators: true }
        );

        if (!user) {
          return res.status(404).json({ message: 'User not found' });
        }
        return res.status(200).json(user);
      } catch (err) {
        console.error(`[ERROR] /users/update/:id -> ${err}`);
         if (err.name === 'ValidationError') {
           const errors = {};
           Object.keys(err.errors).forEach((field) => errors[field] = err.errors[field].message);
           return res.status(400).json({ message: 'User update validation failed', errors });
         }
        return res.status(400).json({
          message: 'Bad Request: Could not update user'
        });
      }
    });
  }

  /**
   * @description Deletes a user by their ID (Admin-only, ideally).
   * @route DELETE /users/:id
   * @access Private (requires authentication)
   * @note You should add authorization logic here
   */
  deleteById() {
    // Standardized route prefix to '/users/'
    this.app.delete('/users/:id', authenticateToken, async (req, res) => {
      // TODO: Add Admin authorization check here
      try {
        const user = await this.UserModel.findByIdAndDelete(req.params.id);
        if (!user) {
          return res.status(404).json({ message: 'User not found' });
        }
        return res.status(200).json({ message: 'User deleted successfully' });
      } catch (err) {
        console.error(`[ERROR] /users/delete/:id -> ${err}`);
        return res.status(500).json({ message: 'Internal Server Error' });
      }
    });
  }

  /**
   * Initializes all routes defined in this controller.
   */
  run() {
    this.create();          // POST /users/register
    this.login();           // POST /users/login
    this.getMyProfile();    // GET /users/me
    this.updateMyProfile(); // PUT /users/me
    this.showAll();         // GET /users
    this.showById();        // GET /users/:id
    this.updateById();      // PUT /users/:id
    this.deleteById();      // DELETE /users/:id
  }
};

// Export the Users class
export default Users;