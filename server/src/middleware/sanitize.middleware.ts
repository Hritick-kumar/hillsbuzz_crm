import { Request, Response, NextFunction } from 'express';

const OPTIONAL_REF_OR_DATE_KEYS = new Set([
  'assignedTo',
  'campaign',
  'client',
  'lead',
  'deal',
  'project',
  'milestone',
  'invoice',
  'quotation',
  'projectManager',
  'reportingManager',
  'accountManager',
  'employee',
  'approver',
  'nextFollowUpDate',
  'expectedClosingDate',
  'deadline',
  'endDate',
  'email',
]);

const sanitizeValue = (val: unknown, allowDottedKeys = false): unknown => {
  if (typeof val === 'string') {
    return val.trim();
  }
  if (Array.isArray(val)) {
    return val.map((item) => sanitizeValue(item, allowDottedKeys));
  }
  if (val && typeof val === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [key, v] of Object.entries(val as Record<string, unknown>)) {
      // Strip MongoDB operators like $gt, $ne, $where and (in body/params) dotted keys
      if (key.startsWith('$') || (!allowDottedKeys && key.includes('.'))) {
        continue;
      }
      const sanitized = sanitizeValue(v, allowDottedKeys);
      if (OPTIONAL_REF_OR_DATE_KEYS.has(key) && sanitized === '') {
        clean[key] = undefined;
      } else {
        clean[key] = sanitized;
      }
    }
    return clean;
  }
  return val;
};

export const sanitizeInput = (req: Request, _res: Response, next: NextFunction) => {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeValue(req.body, false);
  }
  if (req.query && typeof req.query === 'object') {
    // Allow dotted query keys like Meta webhook's hub.mode / hub.verify_token / hub.challenge
    req.query = sanitizeValue(req.query, true) as Request['query'];
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeValue(req.params, false) as Request['params'];
  }
  next();
};
