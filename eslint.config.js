// eslint.config.js

// Imports the 'globals' package, which provides predefined sets of global variables (e.g., for Node.js, browser environments)
import globals from 'globals';
// Imports the core JavaScript plugin from ESLint
import js from '@eslint/js';

// Export the configuration array (this is the new "flat config" format)
export default [
  // 1. Start with the 'eslint:recommended' configuration.
  // This enables a baseline set of rules that catch common problems.
  js.configs.recommended,

  // 2. Add a custom configuration object to override and extend the base rules.
  {
    languageOptions: {
      // Set the ECMAScript (JavaScript) version to support modern syntax
      ecmaVersion: 2022,
      // Specify that the code uses ES Modules (import/export syntax)
      sourceType: 'module',
      // Define the global variables available in the environment
      globals: {
        // Import all standard Node.js global variables (e.g., 'process', 'require', '__dirname')
        ...globals.node
      }
    },
    // Define custom rule settings
    rules: {
      // Change the 'no-unused-vars' rule from an 'error' (default in recommended) to a 'warn'.
      // This prevents builds from failing but still highlights unused variables.
      'no-unused-vars': 'warn',
      // Change 'no-empty' (which flags empty blocks) to a 'warn' instead of an 'error'.
      'no-empty': 'warn'
    }
  }
];