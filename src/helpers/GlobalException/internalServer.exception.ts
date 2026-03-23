import { AppError } from './globalResponse';

export class InternalException extends AppError {
  constructor(message: string) {
    super(500, message);
    this.name = 'InternalException';

    Object.setPrototypeOf(this, InternalException.prototype);
  }
}
