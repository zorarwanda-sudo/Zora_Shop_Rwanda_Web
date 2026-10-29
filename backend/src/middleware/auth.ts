import { Request, Response, NextFunction } from 'express';
import { getSessionUser } from '../utils/sessions';
import { User, UserRole } from '../types';

export interface AuthenticatedRequest extends Request {
  user?: User | null;
}

export async function attachUser(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    req.user = await getSessionUser(req);
  } catch (error) {
    req.user = null;
  }
  next();
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ status: 'error', message: 'Sign in is required.' });
  }
  next();
}

export function requireRole(allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ status: 'error', message: 'Sign in is required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ status: 'error', message: 'You do not have permission to perform this action.' });
    }
    next();
  };
}
