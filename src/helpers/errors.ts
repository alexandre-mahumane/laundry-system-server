export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly code: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class BadRequestError extends AppError {
  constructor(message: string, details?: unknown) {
    super(400, message, 'BAD_REQUEST', details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Sessão inválida ou expirada.') {
    super(401, message, 'UNAUTHORIZED');
  }
}

// Subscrição expirada ou limite do plano atingido.
export class PaymentRequiredError extends AppError {
  constructor(message: string, code: 'SUBSCRIPTION_EXPIRED' | 'PLAN_LIMIT_REACHED') {
    super(402, message, code);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Não tem permissão para esta ação.') {
    super(403, message, 'FORBIDDEN');
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Registo não encontrado.') {
    super(404, message, 'NOT_FOUND');
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, message, 'CONFLICT');
  }
}
