import { app } from 'electron'
import path from 'node:path'
import fs from 'node:fs'
import dotenv from 'dotenv'

export function runtimeEnvPath(): string {
  return app.isPackaged ? path.join(app.getPath('userData'), '.env') : path.resolve('.env')
}

export function loadRuntimeEnv(): void {
  const envPath = runtimeEnvPath()
  if (!app.isPackaged || fs.existsSync(envPath)) {
    dotenv.config({ path: envPath })
  } else {
    fs.writeFileSync(envPath, 'ORACLE_USER=\nORACLE_PW=\nORACLE_CONN_STR=\nYOUTUBE_API_KEY=\n')
  }
}
