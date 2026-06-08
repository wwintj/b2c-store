module.exports = {
  apps: [
    {
      name: "b2c-store",
      cwd: "/opt/b2c-store",
      script: "pnpm",
      args: "start",
      env: {
        NODE_ENV: "production",
        PORT: "3000"
      }
    }
  ]
};
