// Forgot the password or lost the authenticator? Run `npm run admin:reset`, then open /admin to set sign-in up again.
import { rmSync } from 'node:fs';

rmSync('.admin-auth.json', { force: true });
console.log('Admin sign-in removed. Open http://localhost:5173/admin to set a new password and authenticator.');
