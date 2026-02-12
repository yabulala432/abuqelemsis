import sequelize from "../shared/sequelize";
import UserFactory, { User } from "../modules/user/user.model";

async function seedAdmin() {
  try {
    UserFactory(sequelize);

    await sequelize.authenticate();
    await sequelize.sync();

    const email = "admin@library.com";
    const password = "admin123";

    const existing = await User.scope("withSensitive").findOne({
      where: { email },
    });

    if (existing) {
      existing.full_name = existing.full_name || "Admin User";
      existing.role = "SUPER_ADMIN";
      existing.is_active = true;
      existing.password = password;
      await existing.save();
      console.log("✅ Admin user updated:", email);
      return;
    }

    await User.create({
      full_name: "Admin User",
      email,
      password,
      role: "SUPER_ADMIN",
      is_active: true,
    });

    console.log("✅ Admin user created:", email);
  } catch (error) {
    console.error("❌ Failed to seed admin user:", error);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

seedAdmin();
