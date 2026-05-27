import { Request, Response, NextFunction } from 'express';
import { supabase } from '../lib/supabase';

export interface AuthRequest extends Request {
  userId?: string;
  userRole?: 'patient' | 'doctor';
}

/**
 * Middleware: Validates Supabase JWT from Authorization header.
 * Attaches userId and userRole to the request object.
 */
export async function authenticate(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or invalid Authorization header' });
    return;
  }

  const token = authHeader.split(' ')[1];

  const { data: { user }, error } = await supabase.auth.getUser(token);

  if (error || !user) {
    res.status(401).json({ error: 'Invalid or expired token' });
    return;
  }

  req.userId = user.id;
  req.userRole = user.user_metadata?.role as 'patient' | 'doctor';
  next();
}

/**
 * Middleware: Only allows doctor role.
 */
export function requireDoctor(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void {
  if (req.userRole !== 'doctor') {
    res.status(403).json({ error: 'Doctor access required' });
    return;
  }
  next();
}

/**
 * Middleware: Only allows patient role.
 */
export function requirePatient(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void {
  if (req.userRole !== 'patient') {
    res.status(403).json({ error: 'Patient access required' });
    return;
  }
  next();
}

/**
 * Helper: Resolves auth user ID to the doctors table PK UUID
 */
export async function getDoctorId(authUserId: string): Promise<string | null> {
  const { data } = await supabase
    .from('doctors')
    .select('id')
    .eq('user_id', authUserId)
    .single();
  return data?.id ?? null;
}
