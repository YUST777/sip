// A small OpenCode plugin. Commands the agent runs get the person's own settings back, and never see the key or the password.
export const SipShell = async () => ({
  'shell.env': async (_, out) => {
    Object.assign(out.env, JSON.parse(process.env.SIP_REAL_ENV), { SIP_REAL_ENV: '', SIP_API_KEY: '', OPENCODE_SERVER_PASSWORD: '', OPENCODE_CONFIG_CONTENT: '' })
  },
})
