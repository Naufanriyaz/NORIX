
const validatePassword = (password) => {
  const rules = {
    minLength: password.length >= 8,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    specialChar: /[^A-Za-z0-9]/.test(password)
  };

  const errors = [];

  if (!rules.minLength) {
    errors.push('Password must contain at least 8 characters.');
  }

  if (!rules.uppercase) {
    errors.push('Add at least one uppercase letter (A-Z).');
  }

  if (!rules.lowercase) {
    errors.push('Add at least one lowercase letter (a-z).');
  }

  if (!rules.number) {
    errors.push('Add at least one number (0-9).');
  }

  if (!rules.specialChar) {
    errors.push('Add at least one special character (e.g. @, #, $).');
  }

  return {
    isValid: Object.values(rules).every(Boolean),
    rules,
    errors
  };
};

module.exports = { validatePassword };
