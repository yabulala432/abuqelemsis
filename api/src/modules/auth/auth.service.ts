import jwt from "jsonwebtoken";
import {
  BadRequestError,
  InternalServerError,
  UnauthorizedError,
} from "../../errors/errors";
import { User } from "../user/user.model";
import { CreateUserInput } from "../user/user.dto";
import { RefreshToken } from "./refresh-token.modal";
import { generateAccessToken, generateRefreshToken } from "./auth.util";
import config from "../../config/api.config";

export class AuthService {
  async login(email: string, password: string) {
    const user = await User.scope("withSensitive").findOne({
      where: { email },
    });

    if (!user) {
      throw new UnauthorizedError("Invalid credentials");
    }

    if (!user.is_active) {
      throw new UnauthorizedError("Account is inactive");
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      throw new UnauthorizedError("Invalid credentials");
    }

    const accessToken = generateAccessToken(user);
    const refreshToken = await generateRefreshToken(user);

    return {
      user: user.toJSON(),
      accessToken,
      refreshToken,
    };
  }

  refreshTokens = async (oldToken: string) => {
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

  logout = async (token: string) => {
    try {
      await RefreshToken.destroy({ where: { token } });
      return { message: "Logged out successfully" };
    } catch (error) {
      throw new InternalServerError();
    }
  };

  async signUp(payload: CreateUserInput) {
    const existing = await User.findOne({ where: { email: payload.email } });
    if (existing) {
      throw new BadRequestError("Email already in use");
    }

    await User.create(payload);
  }
}
