// src/models/user.mjs
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';

const { Schema } = mongoose;

const userSchema = new Schema({
  firstname: {
    type: String,
    required: [true, 'First name is required.'],
    trim: true,
    minlength: [2, 'First name must be at least 2 characters.']
  },
  lastname: {
    type: String,
    required: [true, 'Last name is required.'],
    trim: true
  },
  email: {
    type: String,
    required: [true, 'Email is required.'],
    unique: true, // Ensures email addresses are unique in the collection
    lowercase: true, // Converts email to lowercase before saving
    trim: true,
    match: [/\S+@\S+\.\S+/, 'Please use a valid email address.']
  },
  password: {
    type: String,
    required: [true, 'Password is required.'],
    minlength: [6, 'Password must be at least 6 characters.']
  },
  avatar: {
    type: String,
    default: 'default_avatar.png' // Default image if none is provided
  }
}, {
  // Schema options
  timestamps: true, // Automatically adds createdAt and updatedAt fields
  collection: 'users', // Explicitly sets the collection name
  minimize: false, // Ensures Mongoose saves empty objects ({}) if submitted
  versionKey: false // Disables the version key (__v field)
});

/**
 * Mongoose 'pre-save' middleware (hook).
 * Hashes the user's password before saving it to the database.
 */
userSchema.pre('save', async function hashPassword(next) {
  // 'this' refers to the document being saved
  const user = this;

  // Only hash the password if it has been modified (or is new)
  if (!user.isModified('password')) {
    return next();
  }

  try {
    // Generate a salt (10 rounds is standard)
    const salt = await bcrypt.genSalt(10);
    // Hash the plain-text password with the salt
    user.password = await bcrypt.hash(user.password, salt);
    // Proceed to the next middleware/save operation
    return next();
  } catch (error) {
    // Pass any errors to the next middleware
    return next(error);
  }
});

/**
 * Configures the schema's 'toJSON' transform.
 * This modifies the object when it's converted to JSON (e.g., in API responses).
 */
userSchema.set('toJSON', {
  transform: (doc, ret) => {
    // 'doc' is the original Mongoose document
    // 'ret' is the plain JavaScript object being returned

    ret.id = ret._id; // Rename _id to id for client-side convenience
    delete ret._id; // Remove the original _id field
    delete ret.password; // CRITICAL: Never send the hashed password to the client

    return ret; // Return the transformed object
  }
});

// Export the schema itself (not the compiled model)
export default userSchema;