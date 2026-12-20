import { AppError } from '../utils/AppError.js';

export function validate(schema, target = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[target]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || target,
        message: issue.message,
      }));
      return next(new AppError('Validation failed', 400, details));
    }
    req[target] = result.data;
    return next();
  };
}
