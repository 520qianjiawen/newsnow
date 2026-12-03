import process from "node:process"

export default defineEventHandler(async (event) => {
  if (event.context.disabledLogin || ["JWT_SECRET", "G_CLIENT_ID", "G_CLIENT_SECRET"].some(k => !process.env[k])) {
    return {
      enable: false,
    }
  }
  return {
    enable: true,
    url: `https://github.com/login/oauth/authorize?client_id=${process.env.G_CLIENT_ID}`,
  }
})
