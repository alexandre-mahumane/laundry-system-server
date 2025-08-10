import jwt from 'jsonwebtoken';

export const tokenService = (userId: string, role: string) => {
  const token = jwt.sign(
    { userId: userId, role: role },
    process.env.JWT_SECRET as string,
    {
      expiresIn: '1000h',
    },
  );
  console.log('token', token);
  return token;
};
