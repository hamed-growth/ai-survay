import { setupLocalApp } from './global-setup.js'

export default async function globalSetup() {
  return setupLocalApp(true)
}
