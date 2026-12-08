import { spawn, execFileSync, type ChildProcess } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const frontendDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const projectRoot = resolve(frontendDirectory, '..')
const pythonExecutable = [
  join(projectRoot, '.venv', 'Scripts', 'python.exe'),
  join(projectRoot, '.venv', 'bin', 'python'),
].find(existsSync) ?? 'python'

export default async function globalSetup() {
  return setupLocalApp()
}

export async function setupLocalApp(mockSupabase = false) {
  const serverEnv = {
    ...process.env,
    APP_ENV: 'development',
    ENABLE_PHASE0_ROUTES: 'true',
    SUPABASE_URL: '',
    SUPABASE_PUBLISHABLE_KEY: '',
    VITE_API_BASE_URL: '',
    VITE_SUPABASE_URL: mockSupabase ? 'https://e2e-demo.supabase.co' : '',
    VITE_SUPABASE_PUBLISHABLE_KEY: mockSupabase ? 'e2e-only-not-a-secret' : '',
    VITE_SUPABASE_ANON_KEY: '',
  }

  execFileSync(pythonExecutable, ['build.py'], {
    cwd: projectRoot,
    env: serverEnv,
    stdio: 'inherit',
  })

  const server: ChildProcess = spawn(
    pythonExecutable,
    ['tests/e2e_server.py'],
    { cwd: projectRoot, env: serverEnv, stdio: 'ignore' },
  )

  try {
    await waitForHealth(server)
  } catch (error) {
    server.kill()
    throw error
  }

  return async () => {
    if (server.exitCode !== null || server.signalCode !== null) return
    await stopServer(server)
  }
}

async function waitForHealth(server: ChildProcess) {
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(`Vercel ASGI test server exited with code ${server.exitCode}`)
    }
    try {
      const response = await fetch('http://127.0.0.1:4173/api/health')
      if (response.ok) return
    } catch {
      // The local ASGI server may still be starting.
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 250))
  }
  throw new Error('Vercel ASGI test server did not become healthy within 30 seconds')
}

async function stopServer(server: ChildProcess) {
  if (server.exitCode !== null || server.signalCode !== null) return
  await new Promise<void>((resolveExit) => {
    const forceKill = setTimeout(() => server.kill('SIGKILL'), 1_000)
    const finalTimeout = setTimeout(resolveExit, 2_000)
    server.once('exit', () => {
      clearTimeout(forceKill)
      clearTimeout(finalTimeout)
      resolveExit()
    })
    // Terminate only the direct Python child; Playwright's Windows shell process tree can hang.
    server.kill('SIGTERM')
  })
}
