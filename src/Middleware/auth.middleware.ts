import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { User, UsersRepository } from '../modules/user/user.repository';
import { NotFoundException } from '../helpers/GlobalException/notfound.exception';

declare global {
  namespace Express {
    interface Request {
      user?: any;
    }
  }
}

const userRepository = new UsersRepository();
export const authenticate = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const token = req.headers.authorization;
    if (!token || !token.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Token não fornecido.' });
    }

    const updatedToken = token.replace('Bearer ', '');

    const secret = process.env.JWT_SECRET as string;
    const decodeToken = jwt.verify(updatedToken, secret);
    req.user = decodeToken;

    next();
  } catch (error: any) {
    console.error('Authentication error:', error.message);
    return res.status(401).json({ message: 'Token inválido ou expirado.' });
  }
};

export const authorize = (roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = req.user;

    if (!user || !roles.includes(user.role)) {
      return res.status(401).json({ message: 'Usuario não autorizado.' });
    }
    next();
  };
}; 

export const recoveryUserInformation = async (
  req: Request,
  res: Response,
): Promise<User> => {
  const user = await userRepository.getById(req.user.id);

  if (user == null) {
    throw new NotFoundException('Usuario não encontrado.');
  }

  return user;
};
