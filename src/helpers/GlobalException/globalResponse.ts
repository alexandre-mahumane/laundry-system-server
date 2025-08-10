export class AppError extends Error {
  statusCode: number;
  error?: string;

  constructor(statusCode: number, message: string, error?: string) {
    super(message); // define o message interno
    this.statusCode = statusCode;
    this.error = error;

    Object.setPrototypeOf(this, new.target.prototype); // Corrige herança
    Error.captureStackTrace(this, this.constructor); // Preserva stack trace
  }
}
