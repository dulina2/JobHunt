import type { NextFunction, Request, RequestHandler, Response } from 'express';

/**
 * Wraps async Express route handlers so rejected promises flow cleanly to errorHandler.
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>,
): RequestHandler {
  return (req, res, next) => {
    void fn(req, res, next).catch(next);
  };
}
