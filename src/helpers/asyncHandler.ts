
export const asyncHandler = (fn: Function) => {
  return (req: any, res: any, next: any) => {
    Promise.resolve(fn(req, res, next)).catch((error) => {
      console.error('AsyncHandler caught error:', error);
      const statusCode = error.statusCode || 500;
      const message = error.message || 'Internal Server Error';
      res.status(statusCode).json({ message });
    });
  };
};
