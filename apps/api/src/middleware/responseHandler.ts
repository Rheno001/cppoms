import type { NextFunction, Request, Response } from 'express';

export function logAction(
  actor: string,
  action: string,
  details?: Record<string, unknown>
): void {
  const ts = new Date().toISOString();
  const suffix = details ? ` | ${JSON.stringify(details)}` : '';
  console.log(`[ACTION] ${ts} | actor=${actor} | ${action}${suffix}`);
}

export function responseEnvelopeAndLogger(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const start = process.hrtime.bigint();
  const originalJson = res.json.bind(res);

  res.json = ((body: unknown) => {
    if (
      body !== null &&
      typeof body === 'object' &&
      'success' in (body as Record<string, unknown>)
    ) {
      return originalJson(body);
    }

    if (res.statusCode >= 400) {
      const errObj =
        body !== null && typeof body === 'object'
          ? (body as Record<string, unknown>)
          : { message: String(body) };

      return originalJson({
        success: false,
        error: {
          code: errObj.error ?? 'Error',
          message: errObj.message ?? 'Request failed',
          ...(errObj.issues ? { issues: errObj.issues } : {}),
        },
        timestamp: new Date().toISOString(),
      });
    }

    return originalJson({
      success: true,
      data: body,
      timestamp: new Date().toISOString(),
    });
  }) as Response['json'];

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000;
    const userLabel = req.currentUser
      ? `${req.currentUser.email} (${req.currentUser.role})`
      : 'anonymous';
    console.log(
      `[HTTP] ${new Date().toISOString()} | ${req.method} ${req.originalUrl} -> ${res.statusCode} (${durationMs.toFixed(1)}ms) | user=${userLabel}`
    );
  });

  next();
}
