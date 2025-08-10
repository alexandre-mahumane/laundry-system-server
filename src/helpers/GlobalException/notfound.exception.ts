import { AppError } from './globalResponse';

export class NotFoundException extends AppError {
  constructor(message: string) {
    super(404, message);
    this.name = 'NotFoundException';

    Object.setPrototypeOf(this, NotFoundException.prototype);
  }
}
