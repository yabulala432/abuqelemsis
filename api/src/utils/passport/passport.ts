import passportJwt from "passport-jwt";
import { Strategy as LocalStrategy } from "passport-local";
import { Strategy as JwtStrategy } from "passport-jwt";
import bcrypt from "bcryptjs";
import config from "../../config/api.config";
import logger from "../loggers/winston";
import { User } from "../../modules/user/user.model";
import { Messages } from "../../errors/messages";

export const localStrategy = new LocalStrategy(
  {
    usernameField: "email",
    passwordField: "password",
  },
  async (
    email: string,
    password: string,
    done: (error: any, user?: any, info?: any) => void
  ) => {
    try {
      const user = await User.scope("withSensitive").findOne({ where: { email } });

      if (!user) {
        return done(null, false, {
          message: Messages.LOGIN_FAILED_INVALID_CREDENTIALS,
        });
      }

      if (!user.is_active) {
        return done(null, false, { message: "Account is inactive" });
      }

      const isMatch = await bcrypt.compare(password, user.password as string);

      if (!isMatch) {
        return done(null, false, {
          message: Messages.LOGIN_FAILED_INVALID_CREDENTIALS,
        });
      }

      return done(null, user.toJSON());
    } catch (error) {
      return done(error);
    }
  }
);

/**
 * Passport JWT Strategy for Token-based Authentication
 */
const jwtStrategy = new JwtStrategy(
  {
    jwtFromRequest: passportJwt.ExtractJwt.fromAuthHeaderAsBearerToken(),
    secretOrKey: config.JWT_SECRET,
  },
  async (jwtPayload: any, done) => {
    try {
      if (!jwtPayload.id) {
        logger.warn("JWT payload missing 'id' property.");
        return done(null, false, { message: Messages.INVALID_TOKEN_PAYLOAD });
      }

      const user = await User.findOne({ where: { id: jwtPayload.id } });

      if (user) {
        return done(null, user.toJSON());
      } else {
        logger.warn(
          `JWT authentication failed: User with ID ${jwtPayload.id} not found.`
        );
        return done(null, false, { message: Messages.USER_NOT_FOUND });
      }
    } catch (error) {
      logger.error(
        `Error during JWT authentication for user ID: ${jwtPayload?.id}`,
        error
      );
      return done(error, false);
    }
  }
);

export default { localStrategy, jwtStrategy };
