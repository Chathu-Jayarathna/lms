export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, ApiError.prototype);
  }

  static badRequest(message = 'Bad Request', code = 'BAD_REQUEST', details?: unknown): ApiError {
    return new ApiError(400, code, message, details);
  }

  static unauthorized(message = 'Authentication required', code = 'UNAUTHORIZED'): ApiError {
    return new ApiError(401, code, message);
  }

  static forbidden(message = 'Access forbidden', code = 'FORBIDDEN'): ApiError {
    return new ApiError(403, code, message);
  }

  static notFound(message = 'Resource not found', code = 'NOT_FOUND'): ApiError {
    return new ApiError(404, code, message);
  }

  static conflict(message = 'Resource conflict', code = 'CONFLICT'): ApiError {
    return new ApiError(409, code, message);
  }

  static unprocessable(message = 'Unprocessable entity', code = 'VALIDATION_ERROR', details?: unknown): ApiError {
    return new ApiError(422, code, message, details);
  }

  static tooManyRequests(message = 'Too many requests. Please try again later.', code = 'RATE_LIMIT_EXCEEDED'): ApiError {
    return new ApiError(429, code, message);
  }

  static internal(message = 'Internal server error', code = 'INTERNAL_ERROR'): ApiError {
    return new ApiError(500, code, message);
  }

  static badGateway(message = 'Bad gateway', code = 'BAD_GATEWAY'): ApiError {
    return new ApiError(502, code, message);
  }

  static serviceUnavailable(message = 'Service unavailable', code = 'SERVICE_UNAVAILABLE'): ApiError {
    return new ApiError(503, code, message);
  }

  static gatewayTimeout(message = 'Gateway timeout', code = 'GATEWAY_TIMEOUT'): ApiError {
    return new ApiError(504, code, message);
  }
}
