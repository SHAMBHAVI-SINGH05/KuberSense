const { z } = require('zod');

const email = z
  .string({ error: 'Email is required' })
  .trim()
  .toLowerCase()
  .email('Invalid email address')
  .max(254);

const registerSchema = z.object({
  name: z.string({ error: 'Name is required' }).trim().min(2, 'Name must be at least 2 characters').max(60),
  email,
  // bcrypt only looks at the first 72 bytes of a password, so longer ones are rejected
  // instead of being silently cut off.
  password: z
    .string({ error: 'Password is required' })
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password must be at most 72 characters'),
});

const loginSchema = z.object({
  email,
  password: z.string({ error: 'Password is required' }).min(1, 'Password is required'),
});

const updateProfileSchema = registerSchema.pick({ name: true });

const changePasswordSchema = z.object({
  currentPassword: z.string({ error: 'Current password is required' }).min(1, 'Current password is required'),
  newPassword: registerSchema.shape.password,
});

module.exports = { registerSchema, loginSchema, updateProfileSchema, changePasswordSchema };
