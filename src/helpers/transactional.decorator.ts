import { db } from '../db/connection';
export function Transactional(): MethodDecorator {
  return function (
    target: object,
    propertyKey: string | symbol,
    descriptor: PropertyDescriptor,
  ) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      return await db.transaction(async (tx) => {
        return await originalMethod.apply(this, [...args, tx]);
      });
    };

    return descriptor;
  };
}
