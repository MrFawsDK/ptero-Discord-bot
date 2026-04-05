import {
  AlreadyHasServerError,
  AlreadyRegisteredError,
  AppError,
  ConfigurationError,
  LockUnavailableError,
  NotRegisteredError,
  OwnershipError,
} from '../domain/errors.ts';

export function toInteractionErrorPayload(error: unknown) {
  if (error instanceof AlreadyRegisteredError) {
    return { content: 'You are already registered. Use `/create` to deploy your server.' };
  }

  if (error instanceof AlreadyHasServerError) {
    return { content: 'You already have a server. Use `/servers` to manage it.' };
  }

  if (error instanceof LockUnavailableError) {
    return { content: error.message };
  }

  if (error instanceof NotRegisteredError) {
    return { content: 'You need to register first. Use `/register`.' };
  }

  if (error instanceof OwnershipError) {
    return { content: error.message };
  }

  if (error instanceof ConfigurationError) {
    return { content: 'The bot is misconfigured. Contact an administrator.' };
  }

  if (error instanceof AppError) {
    return { content: error.message };
  }

  return { content: 'An unexpected error occurred. Please try again later.' };
}
