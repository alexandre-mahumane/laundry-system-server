import { AppError } from './globalResponse';

export class UnauthorizedException extends AppError {
  constructor(message: string) {
    super(401, message);
    this.message = message;

    Object.setPrototypeOf(this, UnauthorizedException.prototype);
  }
}
