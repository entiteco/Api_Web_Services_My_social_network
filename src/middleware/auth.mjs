// src/middleware/auth.mjs
import jwt from 'jsonwebtoken'; // Import the jsonwebtoken library for handling JWTs

// Define the middleware function that Express will use
const authenticateToken = (req, res, next) => {
  // 1. Get the Authorization header from the incoming request.
  // This header typically contains the token.
  const authHeader = req.headers.authorization;

  // 2. Extract the token from the header.
  // The header format is expected to be "Bearer TOKEN".
  // We split the string by space and take the second part (the token itself).
  // If the header is missing or doesn't start with "Bearer ", token will be null.
  const token = authHeader && authHeader.split(' ')[1];

  // 3. If no token was found in the header, deny access.
  if (token == null) {
    // Send a 401 Unauthorized status code and stop processing the request.
    return res.sendStatus(401);
  }

  // 4. Get the JWT secret key from environment variables.
  // This MUST match the secret key used when the token was created (signed).
  const secretKey = process.env.JWT_SECRET;

  // 5. Check if the secret key is actually defined. If not, it's a server configuration error.
  if (!secretKey) {
    console.error('[FATAL] JWT_SECRET is not defined in environment variables.');
    // Send a 500 Internal Server Error status code.
    return res.sendStatus(500);
  }

  // 6. Verify the token using the secret key.
  // jwt.verify() decodes the token, checks the signature, and checks the expiration date.
  // The callback function receives an error (if verification fails) or the decoded payload (user info).
  return jwt.verify(token, secretKey, (err, user) => {
    // 7. If verification fails (e.g., token expired, signature invalid), deny access.
    if (err) {
      // Send a 403 Forbidden status code (indicating the token is invalid/expired, even if provided).
      return res.sendStatus(403);
    }

    // 8. If verification is successful, the 'user' variable contains the decoded JWT payload.
    // Attach this payload to the request object (req.user).
    // This makes the authenticated user's information (like userId, email) available
    // to the subsequent route handlers.
    req.user = user;

    // 9. Call next() to pass control to the next middleware or the actual route handler.
    return next();
  });
};

// Export the middleware function so it can be imported and used in other files (like controllers)
export default authenticateToken;