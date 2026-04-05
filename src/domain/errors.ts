export class AppError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ConfigurationError extends AppError {
  constructor(message: string) {
    super(message, 'CONFIGURATION_ERROR');
  }
}

export class AlreadyRegisteredError extends AppError {
  constructor() {
    super('You are already registered.', 'ALREADY_REGISTERED');
  }
}

export class AlreadyHasServerError extends AppError {
  constructor() {
    super('You already have a server.', 'ALREADY_HAS_SERVER');
  }
}

export class LockUnavailableError extends AppError {
  constructor(message: string) {
    super(message, 'LOCK_UNAVAILABLE');
  }
}

export class NotRegisteredError extends AppError {
  constructor() {
    super('You need to register first.', 'NOT_REGISTERED');
  }
}

export class OwnershipError extends AppError {
  constructor() {
    super('You do not own this server.', 'OWNERSHIP_ERROR');
  }
}

export class ExternalServiceError extends AppError {
  constructor(
    message: string,
    override readonly cause?: unknown,
  ) {
    super(message, 'EXTERNAL_SERVICE_ERROR');
  }
}
