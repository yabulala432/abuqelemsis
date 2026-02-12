import jwt from "jsonwebtoken";
import config from "../../config/api.config";
import { RefreshToken } from "./refresh-token.modal";
import { User } from "../user/user.model";

export const generateAccessToken = (user: User) => {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      is_active: user.is_active,
    },
    config.JWT_SECRET,
    {
      expiresIn: config.ACCESS_EXPIRES_IN,
    }
  );
};

export const generateRefreshToken = async (user: User) => {
  const token = jwt.sign({ id: user.id }, config.REFRESH_SECRET, {
    expiresIn: config.REFRESH_EXPIRES_IN,
  });

  await RefreshToken.create({
    token,
    user_id: user.id,
    expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  return token;
};

export const refreshTokens = async (oldToken: string) => {
  const found = await RefreshToken.findOne({ where: { token: oldToken } });
  if (!found) throw new Error("Invalid refresh token");

  try {
    const payload = jwt.verify(oldToken, config.REFRESH_SECRET) as any;

    const user = await User.findByPk(payload.id);
    if (!user) throw new Error("User not found");

    await found.destroy();

    const accessToken = generateAccessToken(user);
    const refreshToken = await generateRefreshToken(user);

    return { accessToken, refreshToken };
  } catch (err) {
    await found.destroy();
    throw new Error("Token expired or invalid");
  }
};
