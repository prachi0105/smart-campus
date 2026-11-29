const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_UPPER_REGEX = /[A-Z]/;
const PASSWORD_LOWER_REGEX = /[a-z]/;
const PASSWORD_DIGIT_REGEX = /\d/;
const PASSWORD_SPECIAL_REGEX = /[^A-Za-z0-9]/;

export function validatePasswordStrength(password) {
  const errors = [];
  if (typeof password !== 'string' || password.length < 8) {
    errors.push('Password must be at least 8 characters long');
  }
  if (typeof password === 'string') {
    if (!PASSWORD_UPPER_REGEX.test(password)) {
      errors.push('Password must include at least one uppercase letter');
    }
    if (!PASSWORD_LOWER_REGEX.test(password)) {
      errors.push('Password must include at least one lowercase letter');
    }
    if (!PASSWORD_DIGIT_REGEX.test(password)) {
      errors.push('Password must include at least one number');
    }
    if (!PASSWORD_SPECIAL_REGEX.test(password)) {
      errors.push('Password must include at least one special character');
    }
  }
  return errors;
}

export function validateRegisterInput(body = {}) {
  const errors = [];
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (name.length < 2 || name.length > 120) {
    errors.push({ field: 'name', message: 'Name must be between 2 and 120 characters' });
  }
  if (!EMAIL_REGEX.test(email)) {
    errors.push({ field: 'email', message: 'Valid email address is required' });
  }
  const pwErrors = validatePasswordStrength(password);
  for (const msg of pwErrors) {
    errors.push({ field: 'password', message: msg });
  }

  return { errors, name, email, password };
}

export function validateLoginInput(body = {}) {
  const errors = [];
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!EMAIL_REGEX.test(email)) {
    errors.push({ field: 'email', message: 'Valid email address is required' });
  }
  if (!password) {
    errors.push({ field: 'password', message: 'Password is required' });
  }

  return { errors, email, password };
}
