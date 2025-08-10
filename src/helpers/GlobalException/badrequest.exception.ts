import { AppError } from './globalResponse';

export class BadRequestException extends AppError {
  constructor(message: string) {
    super(400, message);
    this.message = message;

    Object.setPrototypeOf(this, BadRequestException.prototype);
  }
}
