export default {
  HOST: process.env.DB_HOST || "aws-1-eu-west-1.pooler.supabase.com",
  USER: process.env.DB_USER || "postgres.ejnnhxbdpgcnaezxrllz",
  PASSWORD: process.env.DB_PASSWORD || "Ay@&2704Ay@&",
  DB: process.env.DB_NAME || "postgres",
  DB_PORT: Number(process.env.DB_PORT) || 5432,
  dialect: "postgres",
  pool: {
    max: 5,
    min: 0,
    acquire: 30000,
    idle: 10000,
  },
};
